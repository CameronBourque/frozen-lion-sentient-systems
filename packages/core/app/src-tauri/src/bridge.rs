// Sidecar: docs/design/core/bridge-window/control/control-api/README.md

use std::collections::VecDeque;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};
use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::{CommandChild, CommandEvent};

const SIDECAR: &str = "sentient-systems-bridge";
const CONFIG_NAME: &str = "sentient-systems.yaml";
const QUIT_WAIT: Duration = Duration::from_secs(5);
const START_LINES: usize = 20;

#[derive(Clone, Debug, PartialEq, serde::Serialize)]
pub struct Address {
    port: u16,
    token: String,
}

#[derive(Default)]
pub struct Bridge {
    address: Mutex<Option<Address>>,
    // Holding the child keeps stdin open; the bridge exits when it closes.
    child: Mutex<Option<CommandChild>>,
    // So an exit the user asked for shows no start error.
    quitting: AtomicBool,
}

// They say why it exited before READY, such as a config with errors.
#[derive(Default)]
struct StartLines(VecDeque<String>);

impl StartLines {
    fn push(&mut self, text: &str) {
        for line in text.lines() {
            if self.0.len() == START_LINES {
                self.0.pop_front();
            }

            self.0.push_back(line.trim_end().to_string());
        }
    }

    fn message(&self, code: Option<i32>) -> String {
        let exited = match code {
            Some(code) => format!("The bridge exited with code {code} before it was ready"),
            None => "The bridge stopped before it was ready".to_string(),
        };

        if self.0.is_empty() {
            return format!("{exited}, and wrote nothing.");
        }

        format!(
            "{exited}. Its last lines:\n\n{}",
            Vec::from(self.0.clone()).join("\n")
        )
    }
}

// The page asks in case the READY line came before it loaded.
#[tauri::command]
pub fn bridge_address(bridge: tauri::State<Bridge>) -> Option<Address> {
    bridge.address.lock().unwrap().clone()
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    quit(&app);
}

fn parse_ready(line: &str) -> Option<Address> {
    let mut parts = line.trim().strip_prefix("READY ")?.split(' ');
    let port = parts.next()?.parse().ok()?;
    let token = parts.next()?.to_string();

    if parts.next().is_some() {
        return None;
    }

    Some(Address { port, token })
}

// A debug build shares npm run dev's config; a release keeps its own.
fn config_path(app: &AppHandle) -> Option<PathBuf> {
    if cfg!(debug_assertions) {
        return Some(repo_config());
    }

    match app.path().app_data_dir() {
        Ok(folder) => Some(folder.join(CONFIG_NAME)),
        Err(error) => {
            say!(
                "Couldn't find the app's data folder, so the bridge keeps its files beside it: {error}"
            );

            None
        }
    }
}

fn repo_config() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .ancestors()
        .nth(4)
        .expect("src-tauri is four folders below the repo root")
        .join("tmp")
        .join(CONFIG_NAME)
}

fn bridge_args(config: Option<&Path>) -> Vec<OsString> {
    let mut args = vec![OsString::from("--window")];

    if let Some(config) = config {
        args.push(OsString::from("--config"));
        args.push(config.as_os_str().to_owned());
    }

    args
}

// The app exits when the bridge does: docs/design/core/bridge-window/README.md
pub fn start(app: &AppHandle) {
    let spawned = app.shell().sidecar(SIDECAR).and_then(|command| {
        command
            .args(bridge_args(config_path(app).as_deref()))
            .spawn()
    });
    let (mut events, child) = match spawned {
        Ok(spawned) => spawned,
        Err(error) => {
            fail(app, format!("The bridge couldn't start: {error}"), 1);

            return;
        }
    };

    *app.state::<Bridge>().child.lock().unwrap() = Some(child);

    let handle = app.clone();

    tauri::async_runtime::spawn(async move {
        // None once the bridge is ready.
        let mut start_lines = Some(StartLines::default());

        while let Some(event) = events.recv().await {
            match event {
                CommandEvent::Stdout(bytes) => {
                    let text = String::from_utf8_lossy(&bytes);

                    if let Some(address) = parse_ready(&text) {
                        on_ready(&handle, address);
                        start_lines = None;
                    } else {
                        on_line(&text, start_lines.as_mut());
                    }
                }
                CommandEvent::Stderr(bytes) => {
                    on_line(&String::from_utf8_lossy(&bytes), start_lines.as_mut());
                }
                CommandEvent::Terminated(payload) => {
                    let bridge = handle.state::<Bridge>();

                    bridge.child.lock().unwrap().take();
                    say!("The bridge exited with code {:?}", payload.code);

                    let code = payload.code.unwrap_or(1);

                    match start_lines.take() {
                        Some(lines) if !bridge.quitting.load(Ordering::SeqCst) => {
                            fail(&handle, lines.message(payload.code), code);
                        }
                        _ => handle.exit(code),
                    }
                }
                _ => {}
            }
        }
    });
}

fn fail(app: &AppHandle, message: String, code: i32) {
    say!("{message}");

    let handle = app.clone();

    app.dialog()
        .message(message)
        .title("Sentient Systems couldn't start")
        .kind(MessageDialogKind::Error)
        .show(move |_| handle.exit(code));
}

// Either way its exit ends the app, as start says.
pub fn quit(app: &AppHandle) {
    app.state::<Bridge>().quitting.store(true, Ordering::SeqCst);

    if let Some(child) = app.state::<Bridge>().child.lock().unwrap().as_mut()
        && let Err(error) = child.write(b"quit\n")
    {
        say!("Couldn't ask the bridge to quit, so it is killed after the wait: {error}");
    }

    let handle = app.clone();

    thread::spawn(move || {
        thread::sleep(QUIT_WAIT);

        let Some(child) = handle.state::<Bridge>().child.lock().unwrap().take() else {
            return;
        };

        if let Err(error) = child.kill() {
            say!("Couldn't kill the bridge, so the app exits without it: {error}");
            handle.exit(1);
        }
    });
}

// The READY line holds the token, so it is neither echoed nor kept.
fn on_ready(app: &AppHandle, address: Address) {
    *app.state::<Bridge>().address.lock().unwrap() = Some(address.clone());
    let _ = app.emit("bridge-ready", address);
}

fn on_line(text: &str, start_lines: Option<&mut StartLines>) {
    echo(text);

    if let Some(lines) = start_lines {
        lines.push(text);
    }
}

fn echo(line: &str) {
    if cfg!(debug_assertions) {
        say!("{}", line.trim_end());
    }
}

#[cfg(test)]
#[path = "../test/bridge.test.rs"]
mod tests;
