// The bridge window app. The window comes from tauri.conf.json.
// docs/design/core/bridge-window/README.md has the design.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("failed to run the app");
}
