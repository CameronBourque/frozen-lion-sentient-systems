// Bridge window app: docs/design/core/bridge-window/README.md

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// eprintln! panics once Ctrl+C ends tauri dev's pipe, which stops the exit.
macro_rules! say {
    ($($arg:tt)*) => {{
        use std::io::Write as _;

        let _ = writeln!(std::io::stderr(), $($arg)*);
    }};
}

mod bridge;
mod tray;
mod window;

use tauri::{AppHandle, RunEvent};

fn main() {
    let app = tauri::Builder::default()
        // First, so a second launch exits before anything else starts.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            window::show(app)
        }))
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(bridge::Bridge::default())
        .invoke_handler(tauri::generate_handler![
            bridge::bridge_address,
            bridge::quit_app
        ])
        .setup(|app| {
            quit_on_ctrl_c(app.handle());
            bridge::start(app.handle());
            tray::build(app)
        })
        .build(tauri::generate_context!())
        .expect("failed to build the app");

    app.run(|_, event| {
        // Only the bridge's exit gives a code, so the app stays in the tray.
        if let RunEvent::ExitRequested {
            api, code: None, ..
        } = event
        {
            api.prevent_exit();
        }
    });
}

// Without a handler, Ctrl+C ends the app at once and leaves the tray icon.
fn quit_on_ctrl_c(app: &AppHandle) {
    let handle = app.clone();

    if let Err(error) = ctrlc::set_handler(move || bridge::quit(&handle)) {
        say!("Couldn't catch Ctrl+C, so it ends the app at once: {error}");
    }
}
