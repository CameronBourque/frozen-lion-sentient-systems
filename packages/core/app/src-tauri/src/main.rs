// The bridge window app. It starts the bridge, and the window comes from
// tauri.conf.json. docs/design/core/bridge-window/README.md has the design.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bridge;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(bridge::Bridge::default())
        .invoke_handler(tauri::generate_handler![bridge::bridge_address])
        .setup(|app| bridge::start(app.handle()))
        .run(tauri::generate_context!())
        .expect("failed to run the app");
}
