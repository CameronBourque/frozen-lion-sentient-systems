// Starts the bridge as the app's sidecar, keeps the address that its READY
// line gives, and quits it. docs/design/core/bridge-window/control/control-api.md
// has the line, the quit line, and the bridge's side.

use std::path::PathBuf;
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::{CommandChild, CommandEvent};

const SIDECAR: &str = "sentient-systems-bridge";
// How long a quit waits for the bridge to stop its run and exit.
const QUIT_WAIT: Duration = Duration::from_secs(5);

#[derive(Clone, Debug, PartialEq, serde::Serialize)]
pub struct Address {
    port: u16,
    token: String,
}

#[derive(Default)]
pub struct Bridge {
    address: Mutex<Option<Address>>,
    // Holding the child keeps the bridge's stdin open, since the bridge exits
    // when it closes. None once the bridge has exited.
    child: Mutex<Option<CommandChild>>,
}

// The page asks for the address in case the READY line came before it loaded.
#[tauri::command]
pub fn bridge_address(bridge: tauri::State<Bridge>) -> Option<Address> {
    bridge.address.lock().unwrap().clone()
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

// A debug build shares the config file that npm run dev uses, at the repo
// root. A release build passes none, so the bridge reads the file next to it.
fn bridge_args() -> Vec<String> {
    let mut args = vec!["--window".to_string()];

    if cfg!(debug_assertions) {
        let root = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .ancestors()
            .nth(4)
            .expect("src-tauri is four folders below the repo root")
            .to_path_buf();

        args.push("--config".to_string());
        args.push(
            root.join("tmp")
                .join("sentient-systems.yaml")
                .to_string_lossy()
                .into_owned(),
        );
    }

    args
}

// The app has nothing to show without the bridge, so it exits when the bridge
// does.
pub fn start(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let (mut events, child) = app.shell().sidecar(SIDECAR)?.args(bridge_args()).spawn()?;

    *app.state::<Bridge>().child.lock().unwrap() = Some(child);

    let handle = app.clone();

    tauri::async_runtime::spawn(async move {
        while let Some(event) = events.recv().await {
            match event {
                CommandEvent::Stdout(bytes) => on_stdout(&handle, &String::from_utf8_lossy(&bytes)),
                CommandEvent::Stderr(bytes) => echo(&String::from_utf8_lossy(&bytes)),
                CommandEvent::Terminated(payload) => {
                    handle.state::<Bridge>().child.lock().unwrap().take();
                    eprintln!("The bridge exited with code {:?}", payload.code);
                    handle.exit(payload.code.unwrap_or(1));
                }
                _ => {}
            }
        }
    });

    Ok(())
}

// Asks the bridge to quit, and kills it if it hasn't exited after QUIT_WAIT.
// Either way its exit ends the app, as start says.
pub fn quit(app: &AppHandle) {
    if let Some(child) = app.state::<Bridge>().child.lock().unwrap().as_mut()
        && let Err(error) = child.write(b"quit\n")
    {
        eprintln!("Couldn't ask the bridge to quit, so it is killed after the wait: {error}");
    }

    let handle = app.clone();

    thread::spawn(move || {
        thread::sleep(QUIT_WAIT);

        let Some(child) = handle.state::<Bridge>().child.lock().unwrap().take() else {
            return;
        };

        if let Err(error) = child.kill() {
            eprintln!("Couldn't kill the bridge, so the app exits without it: {error}");
            handle.exit(1);
        }
    });
}

// The READY line holds the token, so it is the one line not echoed.
fn on_stdout(app: &AppHandle, line: &str) {
    let Some(address) = parse_ready(line) else {
        echo(line);

        return;
    };

    *app.state::<Bridge>().address.lock().unwrap() = Some(address.clone());
    let _ = app.emit("bridge-ready", address);
}

// A debug build shows the bridge's lines in the terminal that runs npm run app.
fn echo(line: &str) {
    if cfg!(debug_assertions) {
        eprintln!("{}", line.trim_end());
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_port_and_token() {
        assert_eq!(
            parse_ready("READY 51234 0123abcd\n"),
            Some(Address {
                port: 51234,
                token: "0123abcd".to_string()
            })
        );
    }

    #[test]
    fn skips_other_lines() {
        assert_eq!(
            parse_ready("12:00:00 info connected Connected to the game's tuner"),
            None
        );
        assert_eq!(parse_ready("READY"), None);
        assert_eq!(parse_ready("READY 51234"), None);
        assert_eq!(parse_ready("READY port 0123abcd"), None);
        assert_eq!(parse_ready("READY 70000 0123abcd"), None);
        assert_eq!(parse_ready("READY 51234 0123abcd extra"), None);
    }

    #[test]
    fn passes_window_and_the_repo_config_in_debug() {
        let args = bridge_args();

        assert_eq!(args[0], "--window");
        assert_eq!(args[1], "--config");
        assert!(PathBuf::from(&args[2]).ends_with("tmp/sentient-systems.yaml"));
        assert!(
            PathBuf::from(&args[2])
                .parent()
                .unwrap()
                .parent()
                .unwrap()
                .join("package.json")
                .exists()
        );
    }
}
