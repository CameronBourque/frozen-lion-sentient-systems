// The bridge window app. It starts the bridge and stays in the tray, and the
// window comes from tauri.conf.json. One copy runs: a second launch shows the
// first copy's window and exits. Every quit goes through bridge::quit.
// docs/design/core/bridge-window/README.md has the design.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// Writes a line to stderr, as eprintln! does, and drops a write that fails.
// Under tauri dev, stderr is a pipe to the Tauri CLI, which Ctrl+C ends
// first. eprintln! would then panic, and the panic would stop the task that
// ends the app on the bridge's exit. Defined before the modules, so they can
// use it.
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
        // First, so a second launch exits before any other plugin or the
        // bridge starts.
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
        // Closing the last window asks to exit with no code, and the app stays
        // in the tray. Only the bridge's exit gives a code, so Quit still exits.
        if let RunEvent::ExitRequested {
            api, code: None, ..
        } = event
        {
            api.prevent_exit();
        }
    });
}

// Ctrl+C in the terminal that runs a debug build quits as the tray's Quit
// does, so the app's exit removes its tray icon. Without a handler, Ctrl+C
// ends the process at once and leaves the icon. It is set before the bridge
// starts, so a Ctrl+C before the READY line shows no start error.
fn quit_on_ctrl_c(app: &AppHandle) {
    let handle = app.clone();

    if let Err(error) = ctrlc::set_handler(move || bridge::quit(&handle)) {
        say!("Couldn't catch Ctrl+C, so it ends the app at once: {error}");
    }
}
