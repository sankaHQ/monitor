//! Explicit local-only Work History capture, repeated-task detection and local export.
use base64::{engine::general_purpose::STANDARD, Engine};
use chrono::Utc;
use monitor_context::{
    Action, Collector, ContextCandidate, ContextEpisode, ContextEvent, ContextSettings,
    ContextStore, ContextWorkflow, Gap, ObjectCategory, Provenance, SessionGate,
};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeSet,
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt as _;
use uuid::Uuid;

#[path = "context_session.rs"]
mod session;
use session::{install_session_notifications, session_available};

const LOCAL_SCOPE: &str = "local";

fn hash(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

struct Runtime {
    store: ContextStore,
    settings: ContextSettings,
    collector: Collector,
    last_gap: Option<Gap>,
    last_browser: Option<Instant>,
    error: Option<String>,
    personal_os_login: bool,
    key_fingerprint: String,
}

impl Runtime {
    fn check_key(&self) -> Result<(), String> {
        if hash(&key(false)?) != self.key_fingerprint {
            return Err("Context key changed; collection disabled".into());
        }
        Ok(())
    }

    fn prune(&mut self) -> Result<bool, String> {
        let removed = self.store.prune(Utc::now()).map_err(|e| e.to_string())?;
        Ok(removed > 0)
    }
}

#[derive(Clone, Default)]
pub struct RuntimeGate(Arc<AtomicU64>);

impl RuntimeGate {
    fn pause(&self) {
        let mut previous = self.generation();
        loop {
            match self.0.compare_exchange(
                previous,
                previous.wrapping_add(2) & !1,
                Ordering::SeqCst,
                Ordering::SeqCst,
            ) {
                Ok(_) => return,
                Err(value) => previous = value,
            }
        }
    }

    pub fn is_active(&self) -> bool {
        self.0.load(Ordering::SeqCst) & 1 == 1
    }

    fn generation(&self) -> u64 {
        self.0.load(Ordering::SeqCst)
    }

    fn activate_explicitly(&self, generation: u64) -> bool {
        self.0
            .compare_exchange(
                generation,
                generation | 1,
                Ordering::SeqCst,
                Ordering::SeqCst,
            )
            .is_ok()
    }
}

#[derive(Clone, Default)]
pub struct ContextState {
    browser_boundary: Arc<std::sync::atomic::AtomicBool>,
    runtime: Arc<Mutex<Option<Runtime>>>,
    pub gate: RuntimeGate,
    session_ready: Arc<std::sync::atomic::AtomicBool>,
    native_gate: Arc<Mutex<Option<SessionGate>>>,
    epoch: Arc<AtomicU64>,
    action_generation: Arc<AtomicU64>,
}

impl ContextState {
    pub fn pause(&self) {
        self.begin_action();
    }

    fn begin_action(&self) -> u64 {
        let generation = self
            .action_generation
            .fetch_add(1, Ordering::SeqCst)
            .wrapping_add(1);
        self.pause_for_preparation();
        generation
    }

    fn pause_for_preparation(&self) {
        self.browser_boundary.store(true, Ordering::SeqCst);
        self.gate.pause();
        if let Ok(gate) = self.native_gate.lock() {
            if let Some(gate) = gate.as_ref() {
                gate.pause();
            }
        }
        self.epoch.fetch_add(1, Ordering::SeqCst);
    }
}

fn key(create: bool) -> Result<[u8; 32], String> {
    let entry = keyring::Entry::new("com.sanka.monitor.context", LOCAL_SCOPE)
        .map_err(|_| "Secure storage unavailable")?;
    match crate::secure_storage::access(false, || entry.get_password()) {
        Ok(value) => STANDARD
            .decode(value)
            .ok()
            .and_then(|v| v.try_into().ok())
            .ok_or("Invalid context key".into()),
        Err(keyring::Error::NoEntry) if create => {
            let mut bytes = [0; 32];
            getrandom::fill(&mut bytes).map_err(|_| "Secure random unavailable")?;
            crate::secure_storage::access(false, || entry.set_password(&STANDARD.encode(bytes)))
                .map_err(|_| "Secure storage unavailable")?;
            Ok(bytes)
        }
        _ => Err("Secure storage unavailable; work history remains paused".into()),
    }
}

async fn with_runtime<T: Send + 'static>(
    app: &AppHandle,
    f: impl FnOnce(&mut Runtime) -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    let state = app.state::<ContextState>().inner().clone();
    let mut expected_epoch = state.epoch.load(Ordering::SeqCst);
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|_| "App directory unavailable")?
        .join("context");
    tauri::async_runtime::spawn_blocking(move || {
        let mut slot = state.runtime.lock().map_err(|_| "Context unavailable")?;
        if state.epoch.load(Ordering::SeqCst) != expected_epoch {
            return Err("Context state changed; try again".into());
        }
        if slot.is_none() {
            state.pause_for_preparation();
            expected_epoch = expected_epoch.wrapping_add(1);
            std::fs::create_dir_all(&dir).map_err(|_| "Context directory unavailable")?;
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700))
                    .map_err(|_| "Context directory unavailable")?;
            }
            let path = dir.join(format!("{LOCAL_SCOPE}.bin"));
            let secret = key(!path.exists())?;
            let store = ContextStore::open(&path, secret).map_err(|e| e.to_string())?;
            if state.epoch.load(Ordering::SeqCst) != expected_epoch {
                return Err("Session changed; try again".into());
            }
            let collector = Collector::default();
            *state
                .native_gate
                .lock()
                .map_err(|_| "Context gate unavailable")? = Some(collector.session_gate());
            *slot = Some(Runtime {
                store,
                settings: ContextSettings::default(),
                collector,
                last_gap: None,
                last_browser: None,
                error: None,
                personal_os_login: false,
                key_fingerprint: hash(&secret),
            });
        }
        let r = slot.as_mut().ok_or("Context unavailable")?;
        if r.prune()? {
            state.epoch.fetch_add(1, Ordering::SeqCst);
        }
        f(r)
    })
    .await
    .map_err(|_| "Context worker unavailable")?
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct History {
    own_os_login: bool,
    settings: ContextSettings,
    active: bool,
    events: Vec<ContextEvent>,
    candidates: Vec<ContextCandidate>,
    episodes: Vec<ContextEpisode>,
    workflows: Vec<ContextWorkflow>,
    error: Option<String>,
    gap: Option<Gap>,
}

#[tauri::command]
pub async fn get_context_history(app: AppHandle) -> Result<History, String> {
    let state = app.state::<ContextState>().inner().clone();
    with_runtime(&app, move |r| {
        let candidates = r.store.pending_candidates(Utc::now());
        let workflows = r.store.workflows();
        let episodes = r
            .store
            .candidates()
            .into_iter()
            .filter(|candidate| {
                candidates.iter().any(|pending| pending.id == candidate.id)
                    || workflows.iter().any(|workflow| workflow.id == candidate.id)
            })
            .flat_map(|candidate| candidate.episodes)
            .collect();
        Ok(History {
            own_os_login: r.personal_os_login,
            settings: r.settings.clone(),
            active: state.gate.is_active() && r.settings.enabled && !r.settings.paused,
            events: r.store.events(),
            candidates,
            episodes,
            workflows,
            error: r.error.clone(),
            gap: r.last_gap,
        })
    })
    .await
}

#[tauri::command]
pub async fn dismiss_context_candidate(app: AppHandle, id: Uuid) -> Result<(), String> {
    app.state::<ContextState>()
        .epoch
        .fetch_add(1, Ordering::SeqCst);
    with_runtime(&app, move |r| {
        r.store
            .dismiss_candidate(id, Utc::now())
            .map_err(|e| e.to_string())
    })
    .await
}

/// An explicit local copy, with no tokens or settings.
#[tauri::command]
pub async fn export_context_history(app: AppHandle) -> Result<bool, String> {
    let state = app.state::<ContextState>().inner().clone();
    let epoch = state.epoch.load(Ordering::SeqCst);
    let bytes = with_runtime(&app, |r| {
        serde_json::to_vec_pretty(&serde_json::json!({
            "schemaVersion": 1,
            "exportedAt": Utc::now(),
            "activity": r.store.events(),
            "repeatedTasks": r.store.pending_candidates(Utc::now()),
            "reviewedTasks": r.store.workflows(),
        }))
        .map_err(|_| "Could not prepare local history".into())
    })
    .await?;
    let dialog = app
        .dialog()
        .file()
        .set_file_name("sanka-monitor-history.json")
        .add_filter("JSON", &["json"]);
    let Some(chosen) = tauri::async_runtime::spawn_blocking(move || dialog.blocking_save_file())
        .await
        .map_err(|_| "Save dialog unavailable")?
    else {
        return Ok(false);
    };
    let path = chosen.into_path().map_err(|_| "Choose a local file")?;
    with_runtime(&app, move |_| {
        write_history_export(&path, &bytes, &state.epoch, epoch)?;
        Ok(true)
    })
    .await
}

fn write_history_export(
    path: &std::path::Path,
    bytes: &[u8],
    epoch: &AtomicU64,
    expected_epoch: u64,
) -> Result<(), String> {
    use std::io::Write;
    if epoch.load(Ordering::SeqCst) != expected_epoch {
        return Err("History changed; export again".into());
    }
    let temporary = path.with_file_name(format!(".sanka-monitor-history-{}.tmp", Uuid::new_v4()));
    let mut options = std::fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let mut file = options
        .open(&temporary)
        .map_err(|_| "Could not create local history file")?;
    let result = (|| {
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        if epoch.load(Ordering::SeqCst) != expected_epoch {
            return Err(std::io::Error::other("History changed"));
        }
        std::fs::rename(&temporary, path)
    })();
    if result.is_err() {
        let _ = std::fs::remove_file(&temporary);
    }
    result.map_err(|_| "Could not save history; review and export again".to_string())
}

async fn settings_operation<P, A, F>(
    state: &ContextState,
    prepare: P,
    apply: A,
) -> Result<(), String>
where
    P: std::future::Future<Output = Result<(), String>>,
    A: FnOnce(u64) -> F,
    F: std::future::Future<Output = Result<(), String>>,
{
    let generation = state.begin_action();
    prepare.await?;
    if state.action_generation.load(Ordering::SeqCst) != generation {
        return Err("Session changed; explicitly resume again".into());
    }
    apply(generation).await
}

fn activate_settings(
    state: &ContextState,
    collector: &mut Collector,
    action: u64,
    session: u64,
    active: bool,
) -> Result<(), String> {
    if state.action_generation.load(Ordering::SeqCst) != action {
        return Err("Session changed; explicitly resume again".into());
    }
    collector.set_session_active(active);
    if active
        && (!state.gate.activate_explicitly(session)
            || state.action_generation.load(Ordering::SeqCst) != action)
    {
        collector.set_session_active(false);
        state.pause_for_preparation();
        return Err("Session changed; explicitly resume again".into());
    }
    Ok(())
}

#[tauri::command]
pub async fn restore_context_storage(app: AppHandle) -> Result<(), String> {
    app.state::<ContextState>().pause();
    tauri::async_runtime::spawn_blocking(move || {
        crate::secure_storage::access(true, || {
            let entry = keyring::Entry::new("com.sanka.monitor.context", LOCAL_SCOPE)?;
            match entry.get_password() {
                Ok(_) | Err(keyring::Error::NoEntry) => {}
                Err(error) => return Err(error),
            }
            let bridge = keyring::Entry::new("com.sanka.monitor.context", "browser-bridge")?;
            match bridge.get_password() {
                Ok(_) | Err(keyring::Error::NoEntry) => Ok(()),
                Err(error) => Err(error),
            }
        })
        .map_err(|_| {
            "Secure storage access was not restored. Recording remains paused.".to_string()
        })
    })
    .await
    .map_err(|_| "Secure storage recovery unavailable".to_string())??;
    crate::browser_context::start(app);
    Ok(())
}

#[tauri::command]
pub async fn set_context_settings(
    app: AppHandle,
    settings: ContextSettings,
    own_os_login: bool,
) -> Result<(), String> {
    let state = app.state::<ContextState>().inner().clone();
    let selection = settings.clone();
    let prepare = async {
        let settings = &selection;
        if !own_os_login && settings.enabled {
            return Err("A shared OS login supports inventory only".into());
        }
        if settings.allowed_app_ids.len() > 30
            || settings.allowed_app_ids.iter().any(|id| {
                !matches!(
                    id.as_str(),
                    "com.apple.TextEdit" | "notepad.exe" | "web:google-sheets"
                )
            })
            || settings
                .allowed_domains
                .iter()
                .any(|d| d != "docs.google.com")
        {
            return Err("Unsupported context selection".into());
        }
        Ok(())
    };
    settings_operation(&state, prepare, |action| {
        let state = state.clone();
        let app = app.clone();
        async move {
            let state = state.clone();
            with_runtime(&app, move |r| {
                let session = state.gate.generation();
                if state.action_generation.load(Ordering::SeqCst) != action {
                    return Err("Session changed; explicitly resume again".into());
                }
                r.settings = settings;
                r.personal_os_login = own_os_login;
                let active = r.settings.enabled
                    && !r.settings.paused
                    && own_os_login
                    && state.session_ready.load(Ordering::SeqCst)
                    && session_available();
                if r.settings.enabled && !r.settings.paused && !active {
                    r.settings.paused = true;
                    return Err(
                        "Recording could not start. Check that this computer is unlocked, then try again."
                            .into(),
                    );
                }
                r.check_key()?;
                if let Err(error) =
                    activate_settings(&state, &mut r.collector, action, session, active)
                {
                    r.settings.paused = true;
                    return Err(error);
                }
                Ok(())
            })
            .await
        }
    })
    .await
}

#[tauri::command]
pub async fn delete_context_history(
    app: AppHandle,
    ids: Option<Vec<Uuid>>,
    workflow_id: Option<Uuid>,
) -> Result<(), String> {
    let state = app.state::<ContextState>().inner().clone();
    let operation = state.begin_action();
    if ids.is_none() && workflow_id.is_none() {
        let dir = app
            .path()
            .app_data_dir()
            .map_err(|_| "App directory unavailable")?
            .join("context");
        tauri::async_runtime::spawn_blocking(move || erase_local_runtime(&state, &dir, operation))
            .await
            .map_err(|_| "Context worker unavailable")?
    } else {
        with_runtime(&app, move |r| {
            r.settings.paused = true;
            if let Some(id) = workflow_id {
                r.store.delete_workflow(id)
            } else {
                r.store.delete(&ids.unwrap_or_default()).map(|_| ())
            }
            .map_err(|e| e.to_string())
        })
        .await
    }
}

#[tauri::command]
pub async fn save_context_workflow(
    app: AppHandle,
    workflow: ContextWorkflow,
) -> Result<(), String> {
    app.state::<ContextState>()
        .epoch
        .fetch_add(1, Ordering::SeqCst);
    with_runtime(&app, move |r| {
        r.store.save_workflow(workflow).map_err(|e| e.to_string())
    })
    .await
}

/// No persisted queue: a normalized browser observation must pass all current vetoes.
pub fn ingest_browser_observation(state: &ContextState, action: Action) -> bool {
    if !state.gate.is_active() || !session_available() {
        state.pause();
        return false;
    }
    let Ok(mut slot) = state.runtime.try_lock() else {
        state.browser_boundary.store(true, Ordering::SeqCst);
        return false;
    };
    let Some(r) = slot.as_mut() else { return false };
    if !r.settings.allows_app("web:google-sheets")
        || !r
            .settings
            .allowed_domains
            .iter()
            .any(|d| d == "docs.google.com")
        || r.last_browser
            .is_some_and(|t| t.elapsed() < Duration::from_secs(1))
    {
        return false;
    }
    if r.check_key().is_err() {
        state.pause();
        return false;
    }
    if !state.gate.is_active() || !session_available() {
        state.pause();
        return false;
    }
    r.last_browser = Some(Instant::now());
    let boundary = state.browser_boundary.swap(false, Ordering::SeqCst);
    let result = r.store.append_with_boundary(
        ContextEvent {
            id: Uuid::new_v4(),
            at: Utc::now(),
            app_id: "web:google-sheets".into(),
            app_name: "Google Sheets".into(),
            action,
            object_category: ObjectCategory::Spreadsheet,
            provenance: Provenance::Inferred,
            gap: None,
        },
        boundary,
    );
    let accepted = matches!(result, Ok(monitor_context::AppendOutcome::Accepted));
    if !accepted {
        state.pause();
    }
    accepted
}

pub fn browser_status(state: &ContextState, pause: bool) -> bool {
    if pause {
        // Keep the boundary even when a store operation currently owns the mutex.
        state.browser_boundary.store(true, Ordering::SeqCst);
        if let Ok(mut slot) = state.runtime.try_lock() {
            if let Some(r) = slot.as_mut() {
                r.last_browser = None;
            }
        }
        return false;
    }
    state.gate.is_active()
        && session_available()
        && state.runtime.try_lock().ok().is_some_and(|slot| {
            slot.as_ref().is_some_and(|r| {
                r.settings.allows_app("web:google-sheets")
                    && r.settings
                        .allowed_domains
                        .iter()
                        .any(|d| d == "docs.google.com")
            })
        })
}

pub fn start(app: AppHandle) {
    install_session_notifications(app.state::<ContextState>().inner().clone());
    let handle = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut last = Instant::now();
        let mut ticks = 0u64;
        loop {
            tokio::time::sleep(Duration::from_millis(250)).await;
            let state = handle.state::<ContextState>().inner().clone();
            if state.gate.is_active()
                && (last.elapsed() > Duration::from_secs(2) || !session_available())
            {
                state.pause();
            }
            last = Instant::now();
            ticks += 1;
            if ticks.is_multiple_of(4) {
                let worker = state.clone();
                let _ = tauri::async_runtime::spawn_blocking(move || {
                    let Ok(mut slot) = worker.runtime.try_lock() else {
                        return;
                    };
                    let Some(r) = slot.as_mut() else { return };
                    if ticks.is_multiple_of(240) {
                        match r.prune() {
                            Ok(true) => {
                                worker.epoch.fetch_add(1, Ordering::SeqCst);
                            }
                            Ok(false) => {}
                            Err(e) => {
                                r.error = Some(e);
                                worker.pause();
                            }
                        }
                    }
                    if !worker.gate.is_active() {
                        return;
                    }
                    // Browser-only recording needs no native Accessibility polling.
                    if !r.settings.allows_app("com.apple.TextEdit")
                        && !r.settings.allows_app("notepad.exe")
                    {
                        r.last_gap = None;
                        return;
                    }
                    if r.check_key().is_err() {
                        worker.pause();
                        r.error = Some("Secure storage unavailable".into());
                        return;
                    }
                    match r.collector.observe(&r.settings) {
                        Ok(Some(event)) if worker.gate.is_active() && session_available() => {
                            if let Err(e) = r.store.append(event) {
                                r.error = Some(e.to_string());
                                worker.pause();
                            }
                        }
                        Err(e) => {
                            r.error = Some(e.to_string());
                            worker.pause();
                        }
                        _ => {}
                    }
                    let gap = r.collector.last_gap();
                    if gap == Some(Gap::Locked) {
                        worker.pause();
                    }
                    if gap != r.last_gap {
                        r.last_gap = gap;
                        if let Some(gap) = gap {
                            let _ = r.store.append(ContextEvent::coverage_gap(Utc::now(), gap));
                        }
                    }
                })
                .await;
            }
        }
    });
}

fn erase_local_runtime(
    state: &ContextState,
    dir: &std::path::Path,
    operation: u64,
) -> Result<(), String> {
    let mut slot = state.runtime.lock().map_err(|_| "Context unavailable")?;
    if state.action_generation.load(Ordering::SeqCst) != operation {
        return Err("Session changed; retry local deletion".into());
    }
    *slot = None;
    erase_context_files(dir)
}

fn context_scopes(dir: &std::path::Path) -> Result<Vec<String>, String> {
    if !dir.exists() {
        return Ok(vec![]);
    }
    if std::fs::symlink_metadata(dir)
        .map_err(|_| "Context directory unavailable")?
        .file_type()
        .is_symlink()
    {
        return Err("Refusing linked context directory".into());
    }
    let mut scopes = BTreeSet::new();
    for entry in std::fs::read_dir(dir).map_err(|_| "Context directory unavailable")? {
        let entry = entry.map_err(|_| "Context entry unavailable")?;
        let name = entry.file_name();
        let name = name.to_string_lossy();
        let Some((scope, _)) = name.split_once('.') else {
            continue;
        };
        if scope == LOCAL_SCOPE
            || (scope.len() == 64 && scope.bytes().all(|b| b.is_ascii_hexdigit()))
        {
            scopes.insert(scope.to_owned());
        }
    }
    Ok(scopes.into_iter().collect())
}

/// Erasure needs no decryption key. Lock the store namespace before removing its exact files.
fn erase_context_files(dir: &std::path::Path) -> Result<(), String> {
    for scope in context_scopes(dir)? {
        let lock_path = dir.join(format!("{scope}.context-lock"));
        if std::fs::symlink_metadata(&lock_path).is_ok_and(|m| m.file_type().is_symlink()) {
            return Err("Refusing linked context lock".into());
        }
        let lock = std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(lock_path)
            .map_err(|_| "Context lock unavailable")?;
        lock.try_lock()
            .map_err(|_| "Context is open elsewhere; close it before erasing")?;
        for entry in std::fs::read_dir(dir).map_err(|_| "Context directory unavailable")? {
            let entry = entry.map_err(|_| "Context entry unavailable")?;
            let name = entry.file_name();
            let name = name.to_string_lossy();
            if name == format!("{scope}.bin")
                || (name.starts_with(&format!("{scope}.bin.context-tmp."))
                    && name.ends_with(".tmp"))
            {
                std::fs::remove_file(entry.path())
                    .map_err(|_| "Local context deletion incomplete")?;
            }
        }
        // Keep the lock inode stable so another process cannot open a replacement lock.
    }
    #[cfg(unix)]
    if dir.exists() {
        std::fs::File::open(dir)
            .and_then(|f| f.sync_all())
            .map_err(|_| "Context deletion could not be synced")?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn local_export_is_private_atomic_and_rejects_stale_snapshots() {
        let directory = std::env::temp_dir().join(format!("monitor-export-{}", Uuid::new_v4()));
        std::fs::create_dir(&directory).unwrap();
        let path = directory.join("history.json");
        let unrelated = directory.join("history.json.tmp");
        std::fs::write(&path, b"original").unwrap();
        std::fs::write(&unrelated, b"unrelated").unwrap();
        let epoch = AtomicU64::new(4);
        assert!(write_history_export(&path, b"stale", &epoch, 3).is_err());
        assert_eq!(std::fs::read(&path).unwrap(), b"original");
        write_history_export(&path, b"{\"activity\":[]}", &epoch, 4).unwrap();
        assert_eq!(std::fs::read(&path).unwrap(), b"{\"activity\":[]}");
        assert_eq!(std::fs::read(&unrelated).unwrap(), b"unrelated");
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            assert_eq!(
                std::fs::metadata(&path).unwrap().permissions().mode() & 0o777,
                0o600
            );
        }
        let target_directory = directory.join("preserved");
        std::fs::create_dir(&target_directory).unwrap();
        assert!(
            write_history_export(&target_directory, b"cannot replace a directory", &epoch, 4)
                .is_err()
        );
        assert!(target_directory.is_dir());
        assert_eq!(std::fs::read_dir(&directory).unwrap().count(), 3);
        std::fs::remove_dir_all(directory).unwrap();
    }

    #[tokio::test]
    async fn enable_command_cannot_resume_after_lock_during_preparation() {
        let state = ContextState::default();
        let (started, ready) = tokio::sync::oneshot::channel();
        let (release, waiting) = tokio::sync::oneshot::channel();
        let available = Arc::new(std::sync::atomic::AtomicBool::new(true));
        let command = settings_operation(
            &state,
            async {
                started.send(()).unwrap();
                waiting.await.unwrap();
                Ok(())
            },
            |action| {
                let state = state.clone();
                let available = available.clone();
                async move {
                    // Same final production activation as set_context_settings. No native observation.
                    let mut collector = Collector::default();
                    activate_settings(
                        &state,
                        &mut collector,
                        action,
                        state.gate.generation(),
                        available.load(Ordering::SeqCst),
                    )
                }
            },
        );
        let lock_and_unlock = async {
            ready.await.unwrap();
            available.store(false, Ordering::SeqCst);
            state.pause();
            available.store(true, Ordering::SeqCst);
            release.send(()).unwrap();
        };
        let (result, ()) = tokio::join!(command, lock_and_unlock);
        assert!(
            result.is_err(),
            "the original user command must stay cancelled after unlock"
        );
        assert!(!state.gate.is_active());
        settings_operation(
            &state,
            async {
                state.pause_for_preparation();
                Ok(())
            },
            |action| {
                let state = &state;
                async move {
                    let mut collector = Collector::default();
                    activate_settings(state, &mut collector, action, state.gate.generation(), true)
                }
            },
        )
        .await
        .unwrap();
        assert!(state.gate.is_active());
        state.pause();
    }

    #[test]
    fn erase_needs_no_key_removes_orphans_and_respects_live_store_locks() {
        let dir = std::env::temp_dir().join(format!("context-erasure-test-{}", Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join(format!("{LOCAL_SCOPE}.bin"));
        let mut store = ContextStore::open(&path, [91; 32]).unwrap();
        store
            .append(ContextEvent::coverage_gap(Utc::now(), Gap::Unsupported))
            .unwrap();
        let orphan = dir.join(format!(
            "{LOCAL_SCOPE}.bin.context-tmp.{}.tmp",
            Uuid::new_v4()
        ));
        std::fs::copy(&path, &orphan).unwrap();
        std::fs::write(dir.join("unrelated.txt"), b"preserve").unwrap();
        assert!(erase_context_files(&dir).is_err());
        assert!(path.exists());
        drop(store);
        erase_context_files(&dir).unwrap();
        assert!(!path.exists());
        assert!(!orphan.exists());
        assert_eq!(
            std::fs::read(dir.join("unrelated.txt")).unwrap(),
            b"preserve"
        );
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn pause_cancels_native_gate_and_invalidates_generation() {
        let state = ContextState::default();
        let mut collector = Collector::default();
        *state.native_gate.lock().unwrap() = Some(collector.session_gate());
        // Explicit synthetic opt-in; this test never calls observe/native capture.
        collector.set_session_active(true);
        let generation = state.gate.generation();
        assert!(state.gate.activate_explicitly(generation));
        let before = state.epoch.load(Ordering::SeqCst);
        state.pause();
        assert!(!state.gate.is_active());
        assert!(!state.gate.activate_explicitly(generation));
        assert!(!collector.session_gate().is_active());
        assert_ne!(before, state.epoch.load(Ordering::SeqCst));
    }
}
