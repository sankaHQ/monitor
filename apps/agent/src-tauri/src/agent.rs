//! Local application state and preferences.
//!
//! Sanka Monitor runs 100% locally: scans (`reports.rs`), regular checks
//! (`checks.rs`), SaaS checks (`saas.rs`) and Work History (`context_history.rs`)
//! never send device, software, SaaS or activity data anywhere. The only
//! optional network request is the self-updater (`updates.rs`), which checks
//! `latest.json` unless turned off by the user or IT policy.

use std::collections::BTreeMap;
use std::path::PathBuf;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_autostart::ManagerExt as _;
use tokio::sync::{Mutex, Notify};

use crate::scan::DeviceInfo;

pub const AGENT_VERSION: &str = env!("CARGO_PKG_VERSION");
/// Passed by the login item: start in the tray without opening the window.
pub const BACKGROUND_ARG: &str = "--background";

#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct AgentConfig {
    /// The person turned off the automatic update check, the app's only
    /// optional network request.
    pub update_checks_off: bool,
    /// The person turned on the browser check: scans read this computer's
    /// browser history to find the SaaS in use. Off by default.
    pub browser_saas_check: bool,
    /// Regular checks: rescan on this schedule and nudge about anything new.
    pub check_schedule: Option<crate::checks::CheckSchedule>,
    pub last_scheduled_check_at: Option<DateTime<Utc>>,
    /// The version that last ran here: a different one means the app was
    /// just updated, and says so once.
    pub last_run_version: Option<String>,
    /// The release notes of the update staged for the next launch.
    pub update_notes: Option<String>,
    /// When the person accepted a check's risk for themselves, by check id
    /// (`local_admin`, `device_management`; see acks.rs).
    pub acknowledged_checks: BTreeMap<String, DateTime<Utc>>,
    /// When an acknowledgeable check first failed in a row of scans, by check
    /// id; it starts the week before an unacknowledged admin account fails.
    pub failing_since: BTreeMap<String, DateTime<Utc>>,
    /// The language of the menu bar menu and app menu (`en`, `ja`), as the
    /// window last resolved it from Settings → Language (locale.rs).
    pub ui_language: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StatusView {
    pub agent_version: String,
    pub device: DeviceInfo,
    pub launch_at_login: bool,
    /// The automatic update check is on (the default).
    pub update_checks: bool,
    /// IT policy (`DisableUpdateChecks`) turned automatic update checks off.
    pub update_checks_managed_off: bool,
    pub last_update_check_at: Option<DateTime<Utc>>,
    pub update_check_error: Option<String>,
    /// A newer version is downloaded and installs when the app restarts.
    pub update_ready: Option<crate::updates::UpdateInfo>,
    /// The app was just updated to this version: its notes, shown once.
    pub just_updated: Option<crate::updates::UpdateInfo>,
    pub first_run: bool,
}

/// The window reloads the status when this fires (an update that finished
/// downloading, an acknowledged check).
pub const STATUS_EVENT: &str = "status-changed";

/// Lock order: `scan_lock` comes before `config`, `last_scan` and
/// `checks_lock`: whatever changes what a scan reads (the browser check, the
/// allowlist) waits for the scan in flight, so it cannot bring old results back.
#[derive(Default)]
pub struct AgentState {
    pub config: Mutex<AgentConfig>,
    /// Wakes the update loop when automatic update checks are turned back on.
    pub update_wake: Notify,
    /// One update check or install at a time (the loop and the Update button).
    pub update_lock: Mutex<()>,
    /// The latest local scan, and the reports saved from it this session.
    pub last_scan: Mutex<Option<monitor_report::ScanReport>>,
    pub saved_reports: Mutex<Vec<crate::reports::SavedReport>>,
    /// One local scan at a time.
    pub scan_lock: Mutex<()>,
    /// When the update check last ran, and why it last failed.
    pub last_update_check_at: Mutex<Option<DateTime<Utc>>>,
    pub update_check_error: Mutex<Option<String>>,
    /// Wakes the regular-check loop when its schedule changes.
    pub schedule_wake: Notify,
    /// One read-modify-write of the regular checks' state at a time.
    pub checks_lock: Mutex<()>,
    /// A downloaded update waiting for the app to restart.
    pub staged_update: Mutex<Option<crate::updates::Staged>>,
    /// This launch is the first after an update; its notes show until dismissed.
    pub just_updated: Mutex<bool>,
    /// No version of the app ran here before this launch: the window opens on
    /// the welcome screen.
    pub first_run: Mutex<bool>,
}

fn config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("app data dir unavailable: {err}"))?;
    Ok(dir.join("config.json"))
}

pub fn load_config(app: &AppHandle) -> AgentConfig {
    let Ok(path) = config_path(app) else {
        return AgentConfig::default();
    };
    std::fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

/// A login item must point at an installed copy, not at the mounted disk
/// image or a translocated quarantine copy whose path changes every launch.
pub(crate) fn running_installed() -> bool {
    std::env::current_exe().is_ok_and(|exe| {
        let exe = exe.to_string_lossy();
        !(exe.starts_with("/Volumes/") || exe.contains("/AppTranslocation/"))
    })
}

/// Writes through a temporary file and a rename, so a crash never leaves a
/// torn config.
pub(crate) fn save_config(app: &AppHandle, config: &AgentConfig) -> Result<(), String> {
    let path = config_path(app)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|err| err.to_string())?;
    }
    let text = serde_json::to_string_pretty(config).map_err(|err| err.to_string())?;
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, text).map_err(|err| err.to_string())?;
    std::fs::rename(&tmp, path).map_err(|err| err.to_string())
}

pub async fn status_view(app: &AppHandle) -> StatusView {
    let state: State<'_, AgentState> = app.state();
    let config = state.config.lock().await.clone();
    let device = tauri::async_runtime::spawn_blocking(crate::scan::device_info_cached)
        .await
        .unwrap_or_else(|_| crate::scan::device_info_cached());
    let last_update_check_at = *state.last_update_check_at.lock().await;
    let update_check_error = state.update_check_error.lock().await.clone();
    let update_checks_managed_off =
        tauri::async_runtime::spawn_blocking(crate::updates::managed_disable_update_checks)
            .await
            .unwrap_or(false);
    let update_ready = crate::updates::ready(app).await;
    let just_updated = crate::updates::just_updated(app, &config).await;
    let first_run = *state.first_run.lock().await;
    StatusView {
        agent_version: AGENT_VERSION.to_string(),
        device,
        launch_at_login: app.autolaunch().is_enabled().unwrap_or(false),
        update_checks: !config.update_checks_off && !update_checks_managed_off,
        update_checks_managed_off,
        last_update_check_at,
        update_check_error,
        update_ready,
        just_updated,
        first_run,
    }
}

/// Remembers which version runs now: the first launch ever opens on the
/// welcome screen, and the first after an update shows its notes.
pub fn note_this_version(config: &mut AgentConfig) -> (bool, bool) {
    let first_run = config.last_run_version.is_none();
    let updated = config
        .last_run_version
        .as_deref()
        .is_some_and(|previous| previous != AGENT_VERSION);
    config.last_run_version = Some(AGENT_VERSION.to_string());
    (first_run, updated)
}

/// The welcome screen was seen.
#[tauri::command]
pub async fn finish_first_run(app: AppHandle) {
    *app.state::<AgentState>().first_run.lock().await = false;
}

#[tauri::command]
pub async fn get_status(app: AppHandle) -> StatusView {
    status_view(&app).await
}

#[tauri::command]
pub async fn set_launch_at_login(app: AppHandle, enabled: bool) -> Result<StatusView, String> {
    let launcher = app.autolaunch();
    if enabled {
        launcher.enable()
    } else {
        launcher.disable()
    }
    .map_err(|err| err.to_string())?;
    Ok(status_view(&app).await)
}

/// Turns the automatic update check on or off. Turning it on checks now.
#[tauri::command]
pub async fn set_update_checks(app: AppHandle, enabled: bool) -> Result<StatusView, String> {
    let state: State<'_, AgentState> = app.state();
    {
        let mut config = state.config.lock().await;
        let mut next = config.clone();
        next.update_checks_off = !enabled;
        save_config(&app, &next)?;
        *config = next;
    }
    if enabled {
        state.update_wake.notify_one();
    }
    Ok(status_view(&app).await)
}
