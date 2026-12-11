// The tray icon, with Open and Quit, and the window that Open builds.
// docs/design/core/bridge-window/README.md has the design.

use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{App, AppHandle, Manager, WebviewWindowBuilder};

use crate::bridge;

// The window's entry in tauri.conf.json.
const WINDOW: &str = "main";

pub fn build(app: &App) -> Result<(), Box<dyn std::error::Error>> {
    let open = MenuItem::with_id(app, "open", "Open", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let mut tray = TrayIconBuilder::new()
        .tooltip("Sentient Systems")
        .menu(&Menu::with_items(app, &[&open, &quit])?)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => open_window(app),
            "quit" => bridge::quit(app),
            _ => {}
        });

    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }

    tray.build(app)?;

    Ok(())
}

// Shows the window if it is open. Otherwise builds it from its tauri.conf.json
// entry, so it gets the same size and browser arguments as at the start.
fn open_window(app: &AppHandle) {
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
        eprintln!("tauri.conf.json has no window labeled {WINDOW}, so Open shows nothing");

        return;
    };

    if let Err(error) =
        WebviewWindowBuilder::from_config(app, config).and_then(|builder| builder.build())
    {
        eprintln!("Couldn't open the window: {error}");
    }
}
