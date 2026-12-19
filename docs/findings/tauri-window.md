# Tauri window

Status: confirmed on Windows 10, without the game running. A Tauri window starts a Node SEA sidecar, reads its status over localhost, and stops it when the app exits or is killed. Closing the window frees the WebView2 memory while the sidecar keeps running.

The spike tests a window for the [phase 3 bridge GUI](../roadmap/phase-3/README.md). A stub stands in for the bridge, so the memory figures are the window's cost on top of the bridge.

## Questions

1. How much memory and GPU time does the open window take while Civ VI is running, and does the game's frame rate change?
2. Does the same build run on Linux with WebKitGTK, and how much memory does it take there?

## What we know now

- **Toolchain.** Tauri 2 builds on Rust 1.100 with the newest crates, `tauri` 2.13.0, and no resolver fallback. Confirmed. Source: Local build of `packages/core/app/`, 2026-12-10.

  On Rust 1.84 it builds only when Cargo resolves with `CARGO_RESOLVER_INCOMPATIBLE_RUST_VERSIONS=fallback`, which picks `tauri` 2.11.6. The newest crates need the `edition2024` Cargo feature, which Rust 1.84 lacks. Confirmed. Source: Local build, 2026-12-03.
- **Size.** The release app is 7.8 MB, without the sidecar. The sidecar is a Node SEA of about 100 MB, as for the bridge in [build-tooling.md](build-tooling.md#what-we-know-now). Confirmed. Source: [Results](#results).
- **Sidecar start.** `app.shell().sidecar("bridge-stub")` in `tauri-plugin-shell` starts the file that `bundle.externalBin` names.

  The build copies it next to the app as `bridge-stub.exe`. No console window opens, but the sidecar still gets a `conhost` child of about 6 MB private. Confirmed. Source: Local run, 2026-12-03.
- **Address handoff.** The sidecar listens on port 0 at `127.0.0.1` and prints `READY <port> <token>` on stdout.

  The Rust side reads the line, stores it, and sends it to the page as an event. The page also asks for it with a command, in case the line came before the page loaded. Confirmed. Source: Local run, 2026-12-03.
- **Page origin.** On Windows, the page's origin is `http://tauri.localhost`. The sidecar answers the CORS preflight for that origin and the `Authorization` header. The window's CSP needs `http://127.0.0.1:*` in `connect-src`. Confirmed. Source: The sidecar log, 2026-12-03.
- **Kill safety.** `tauri-plugin-shell` keeps the sidecar's stdin open as a pipe.

  When the app is force-killed, the pipe closes, and the sidecar's `stdin` `end` event fires within 1 ms. No sidecar or WebView2 process outlives the app. Confirmed, with `Stop-Process -Force` on the app. Source: [Results](#results).
- **Close to tray.** Closing the last window raises `RunEvent::ExitRequested` with no code. `api.prevent_exit()` keeps the app in the tray, and every `msedgewebview2` process exits. The sidecar keeps running and serving. Confirmed. Source: [Results](#results).
- **Tray.** After the window is closed, **Open** in the tray menu builds it again from its `tauri.conf.json` entry, and its WebView2 processes start with `--disable-gpu`. **Quit** writes `quit` to the bridge's stdin. The bridge exits with code 0 within 0.1 seconds, and its exit ends the app.

  No app, bridge, or `msedgewebview2` process remains. Confirmed with clicks on the tray icon in `packages/core/app/`. Source: Local run, 2026-12-10.
- **Memory.** With the window open, the app and its WebView2 processes take about 165 MB private. With `--disable-gpu`, they take about 100 MB, and the page looks the same.

  In the tray, the app takes about 6 MB. The WebView2 GPU process is the largest single process, at about 82 MB private. Confirmed, without the game running. Source: [Results](#results).
- **Installer.** `tauri build` bundles the sidecar into the NSIS installer, which is 28.24 MB with the bridge. `tauri-cli` 2.13.0 downloads NSIS 3.13 and `nsis_tauri_utils` 0.6.1 on its first build, and checks their hashes.

  A silent install, `/S`, puts `sentient-systems-app.exe`, `sentient-systems-bridge.exe`, and `uninstall.exe` in `%LOCALAPPDATA%\Sentient Systems`.

  The installed app starts the bridge from there, with `--config` in its data folder. A silent uninstall keeps the data folder. Confirmed. Source: Local install, 2026-12-19.
- **Released installer.** Microsoft Edge flags `sentient-systems-setup-win32-x64.exe` as not commonly downloaded. It offers **Delete** first, with **Keep** in that button's menu.

  SmartScreen shows "Windows protected your PC" with "Unknown publisher", and **Run anyway** appears only after **More info**.

  The installer shows no admin prompt, and its default folder is `%LOCALAPPDATA%\Sentient Systems`. Without the WebView2 runtime, it downloads and runs the WebView2 bootstrapper, which takes a few minutes with no progress shown.

  It always adds both **Sentient Systems** and **Sentient Systems console** to the Start menu. Its last page offers a desktop shortcut for the window.

  With no game, the window and the console both show "Can't reach the game. The bridge connects again once the game is running." The bridge writes `sentient-systems.yaml` and `logs/` to `%APPDATA%\dev.sentient-systems.window`, and logs `started` with "Waiting for the game's tuner".

  An uninstall from **Settings > Apps** with **Delete the application data** ticked removes the install folder, the data folder, and the desktop shortcut. The Start menu's **Recently added** list shows both entries for a few seconds more.

  Confirmed with core v0.93.0. Source: Windows Sandbox on Windows 10, 2026-12-19.
- **Gate.** The installed app, started from the Start menu with no terminal, plays a single-agent game. It connects to the tuner at the game's main menu, and the setup signs in to ChatGPT and applies `openai gpt-6.2-sol` in Subscription token mode.

  A **Start** before a game loads logs `resync_failed` and waits. After the load, **Start** plays turn 1: the agent founds a city, sets research and production, moves a unit, and ends the turn.

  **Pause** holds the run, and a model reply that arrives during the pause is used after **Resume**. A session turn count of 1 stops the run when turn 1 ends.

  **Stop** in the middle of turn 2 cancels the turn after the unit move in progress. The next **Start** plays turn 2 from the game's state, ends it, and goes on to turn 3.

  Confirmed with core v0.93.0. Source: The log in the app's data folder, 2026-12-19.
- **Updater signature.** `bundle.createUpdaterArtifacts` needs `plugins.updater.pubkey` in the config, or the bundle step fails with `plugins > updater doesn't exist`. That config makes `generate_context!` use `serde_json`, so the app's crate needs it as a dependency.

  With no `TAURI_SIGNING_PRIVATE_KEY`, the build writes the installer and then fails with `A public key has been found, but no private key`. With the key and its password, it writes a 452-byte `.sig` beside the installer. Confirmed with a throwaway key. Source: Local build, 2026-12-19.
- **MSIX container.** A program started from inside an MSIX app, such as a shell that the Claude desktop app runs, writes `%LOCALAPPDATA%` and `%APPDATA%` into that app's `Packages\<package>\LocalCache` folder.

  An install from there lands in that folder, and only that app sees it. Confirmed. Source: Local install, 2026-12-19.

## Method

1. Build the stub sidecar: `node --build-sea sea-config.json` in `sidecar/`. It writes `src-tauri/binaries/bridge-stub-x86_64-pc-windows-msvc.exe`.
2. In `src-tauri/`, run `cargo build --release`.
3. Start the app, and check that the window shows a turn count that goes up every 3 seconds.
4. Check that `%TEMP%\tauri-spike-sidecar.log` shows `first status request from http://tauri.localhost`.
5. After 20 seconds, sum the working set and private bytes of the app and every process under it, found by `ParentProcessId`.
6. Close the window with `CloseMainWindow()`, wait 10 seconds, and measure again.
7. Force-kill the app with `Stop-Process -Force`, and check that the sidecar log shows `stopping: parent pipe closed` and that no `bridge-stub` process remains.
8. Repeat steps 3, 5, and 7 with `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--disable-gpu`.

To check the installer, run these from a terminal outside any MSIX app:

1. Run `npm run build:app` at the repo root.
2. Run the installer in `packages/core/app/src-tauri/target/release/bundle/nsis/` with `/S`, and check the files in `%LOCALAPPDATA%\Sentient Systems`.
3. Start the app from its Start menu shortcut. Check that the bridge's command line, from `Get-CimInstance Win32_Process`, has `--config` in `%APPDATA%\dev.sentient-systems.window`, and that the bridge wrote its config file and logs there.
4. Run `uninstall.exe /S`, and check that the data folder remains.

To check the released installer, in Windows Sandbox:

1. In Microsoft Edge, download `sentient-systems-setup-win32-x64.exe` from the core release, and run it. Note what Edge and SmartScreen show, and check that no admin prompt appears.
2. Check that the Start menu has **Sentient Systems** and **Sentient Systems console**. Start each one, and check that its header shows that it can't reach the game.
3. Check that `%APPDATA%\dev.sentient-systems.window` holds `sentient-systems.yaml` and a log with `"event":"started"`.
4. Quit both, and uninstall from **Settings > Apps** with **Delete the application data** ticked. Check that `%LOCALAPPDATA%\Sentient Systems`, the data folder, and the shortcuts are gone.

## Results

Memory is in MB, from `WorkingSet64` and `PrivateMemorySize64`. Working sets count shared pages once per process, so their sum overstates the total. Private bytes are the memory that the game can't use.

| Case | App | WebView2, all processes | Sidecar and `conhost` | Window total, private |
| --- | --- | --- | --- | --- |
| Window open | 22.9 working, 5.6 private | 315.2 working, 159.4 private | 50.7 working, 28.1 private | 165.0 |
| Window closed, in the tray | 23.0 working, 5.6 private | No processes | 50.9 working, 28.1 private | 5.6 |
| Window open, `--disable-gpu` | 22.8 working, 5.6 private | 278.1 working, 94.3 private | 50.6 working, 28.9 private | 99.9 |

The window open runs had 6 WebView2 processes. The largest was the GPU process, at 82.2 MB private, and `--disable-gpu` removed most of it.

The first force-kill logged `stopping: parent pipe closed` 1 ms before `stopped`. Neither force-kill left a `bridge-stub` or `msedgewebview2` process.

Date checked: 2026-12-03, on Windows 10 with Node 26.12.0, Rust 1.84.0, `tauri` 2.11.6, and the WebView2 runtime that Windows had installed. The installer: 2026-12-19, on the same machine with Rust 1.100 and `tauri-cli` 2.13.0.

The released installer: 2026-12-19, core v0.93.0 in Windows Sandbox on Windows 10. The gate: 2026-12-19, core v0.93.0 with Civ VI on the first machine.
