// Window: docs/design/core/bridge-window/README.md

use tauri::{AppHandle, Manager, WebviewWindowBuilder};

// The window's entry in tauri.conf.json.
const WINDOW: &str = "main";

// Built from its entry, so it gets the start's size and arguments.
pub fn show(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(WINDOW) {
        let _ = window.unminimize();
        let _ = window.set_focus();

        return;
    }

    let Some(config) = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == WINDOW)
    else {
        say!("tauri.conf.json has no window labeled {WINDOW}, so the app shows none");

        return;
    };

    if let Err(error) =
        WebviewWindowBuilder::from_config(app, config).and_then(|builder| builder.build())
    {
        say!("Couldn't open the window: {error}");
    }
}
