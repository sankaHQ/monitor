#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod acks;
mod agent;
mod browser_context;
mod checks;
mod cli;
mod context_history;
mod locale;
mod reports;
mod saas;
mod scan;
mod secure_storage;
mod tray;
mod updates;

use tauri::{AppHandle, Manager, RunEvent};
use tauri_plugin_autostart::MacosLauncher;

/// The window opens on Settings and checks for a newer version.
pub(crate) const CHECK_FOR_UPDATES_EVENT: &str = "check-for-updates";

/// The app menu item that opens Settings and checks for an update.
pub(crate) const CHECK_FOR_UPDATES_MENU_ID: &str = "check-for-updates";

pub(crate) fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn main() {
    // `scan`, `--help` and `--version` run without the app: no window, tray,
    // single-instance hand-off, app data or network.
    let args: Vec<String> = std::env::args().collect();
    if let Some(code) = browser_context::run_if_host(&args) {
        std::process::exit(code);
    }
    let env_lang = std::env::var("LC_ALL")
        .ok()
        .or_else(|| std::env::var("LANG").ok());
    if let Some(command) = cli::parse(&args, env_lang.as_deref()) {
        std::process::exit(cli::run(command));
    }

    tauri::Builder::default()
        // First: a second launch brings the running app's window to the front.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app);
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![agent::BACKGROUND_ARG]),
        ))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(agent::AgentState::default())
        .manage(context_history::ContextState::default())
        .on_menu_event(|app, event| {
            if event.id().as_ref() == CHECK_FOR_UPDATES_MENU_ID {
                show_main_window(app);
                let _ = tauri::Emitter::emit(app, CHECK_FOR_UPDATES_EVENT, ());
            }
        })
        .invoke_handler(tauri::generate_handler![
            locale::set_ui_language,
            browser_context::register_context_browser_host,
            browser_context::open_context_browser_extension,
            context_history::get_context_history,
            context_history::dismiss_context_candidate,
            context_history::export_context_history,
            context_history::set_context_settings,
            context_history::restore_context_storage,
            context_history::delete_context_history,
            context_history::save_context_workflow,
            acks::acknowledge_check,
            agent::get_status,
            agent::set_launch_at_login,
            agent::set_update_checks,
            agent::finish_first_run,
            updates::install_update,
            updates::check_for_update,
            updates::dismiss_update_notes,
            reports::scan_device,
            reports::get_scan,
            reports::save_report,
            reports::get_saved_reports,
            reports::reveal_report,
            reports::open_report,
            saas::get_saas_settings,
            saas::set_browser_check,
            saas::choose_allowlist,
            saas::clear_allowlist,
            checks::set_check_schedule,
            checks::dismiss_nudges,
        ])
        .setup(|app| {
            tray::build(app.handle())?;

            let handle = app.handle().clone();
            let mut config = agent::load_config(&handle);
            let (first_run, just_updated) = agent::note_this_version(&mut config);
            let _ = agent::save_config(&handle, &config);
            // Running regular checks: the login item starts it quietly in the tray.
            let has_work = config.check_schedule.is_some();
            tauri::async_runtime::block_on(async {
                let state: tauri::State<'_, agent::AgentState> = handle.state();
                *state.config.lock().await = config;
                *state.first_run.lock().await = first_run;
                *state.just_updated.lock().await = just_updated;
            });
            // Native menus in the language the window last chose; the window
            // reports it again once it has loaded.
            #[cfg(target_os = "macos")]
            {
                let lang = tauri::async_runtime::block_on(locale::current(&handle));
                app.set_menu(locale::app_menu(&handle, lang)?)?;
            }
            tauri::async_runtime::block_on(tray::refresh(&handle));

            context_history::start(handle.clone());
            browser_context::start(handle.clone());
            checks::spawn_schedule_loop(handle.clone());
            updates::spawn_update_loop(handle.clone());
            tray::spawn_refresh_loop(handle.clone());

            // The login item starts the app in the tray when regular checks are
            // on; any other launch opens the window.
            let background = std::env::args().any(|arg| arg == agent::BACKGROUND_ARG);
            // An update installed while the window was closed relaunches here,
            // and stays in the tray like the app it replaced.
            let relaunched = updates::take_background_relaunch(&handle);
            if !relaunched && (!has_work || !background) {
                show_main_window(&handle);
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            // Tray-resident app: closing the window hides it; quitting lives
            // in the tray menu.
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building Sanka Monitor")
        .run(on_run_event);
}

/// Opening the running app from Finder or Spotlight (macOS sends "reopen",
/// not a second launch) shows the window: a full menu bar can hide the tray
/// icon on a MacBook with a notch.
#[cfg(target_os = "macos")]
fn on_run_event(app: &AppHandle, event: RunEvent) {
    if matches!(event, RunEvent::Exit) {
        browser_context::shutdown(app);
    }
    if let RunEvent::Reopen { .. } = event {
        show_main_window(app);
    }
}

#[cfg(not(target_os = "macos"))]
fn on_run_event(app: &AppHandle, event: RunEvent) {
    if matches!(event, RunEvent::Exit) {
        browser_context::shutdown(app);
    }
}
