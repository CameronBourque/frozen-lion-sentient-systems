// The bridge window app. It starts the bridge and stays in the tray, and the
// window comes from tauri.conf.json. docs/design/core/bridge-window/README.md
// has the design.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bridge;
mod tray;

use tauri::RunEvent;

fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(bridge::Bridge::default())
        .invoke_handler(tauri::generate_handler![bridge::bridge_address])
        .setup(|app| {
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
