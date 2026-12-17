// The window, which Open in the tray and a second launch of the app show.
// docs/design/core/bridge-window/README.md has the design.

use tauri::{AppHandle, Manager, WebviewWindowBuilder};

// The window's entry in tauri.conf.json.
const WINDOW: &str = "main";

// Shows the window if it is open. Otherwise builds it from its tauri.conf.json
// entry, so it gets the same size and browser arguments as at the start.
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
        eprintln!("tauri.conf.json has no window labeled {WINDOW}, so the app shows none");

        return;
    };

    if let Err(error) =
        WebviewWindowBuilder::from_config(app, config).and_then(|builder| builder.build())
    {
        eprintln!("Couldn't open the window: {error}");
    }
}
