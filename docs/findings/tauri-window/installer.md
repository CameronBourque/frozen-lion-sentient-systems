# Bridge window installer

Status: confirmed on Windows 10. The NSIS installer that `tauri build` makes installs the app and the bridge for one user with no admin prompt, and the released installer installs, runs, and uninstalls in Windows Sandbox.

The installer ships the window from the [phase 3 bridge GUI](../../roadmap/phase-3/README.md). [window.md](window.md) covers the window and its sidecar.

## Questions

None open.

## What we know now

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
- **Updater signature.** `bundle.createUpdaterArtifacts` needs `plugins.updater.pubkey` in the config, or the bundle step fails with `plugins > updater doesn't exist`. That config makes `generate_context!` use `serde_json`, so the app's crate needs it as a dependency.

  With no `TAURI_SIGNING_PRIVATE_KEY`, the build writes the installer and then fails with `A public key has been found, but no private key`. With the key and its password, it writes a 452-byte `.sig` beside the installer. Confirmed with a throwaway key. Source: Local build, 2026-12-19.
- **MSIX container.** A program started from inside an MSIX app, such as a shell that the Claude desktop app runs, writes `%LOCALAPPDATA%` and `%APPDATA%` into that app's `Packages\<package>\LocalCache` folder.

  An install from there lands in that folder, and only that app sees it. Confirmed. Source: Local install, 2026-12-19.

## Method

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

The local installer was 28.24 MB, and the released one 28.28 MB, 29,656,660 bytes. The released installer's WebView2 download took a few minutes in a Sandbox with no runtime.

Date checked: 2026-12-19, on Windows 10 with Rust 1.100 and `tauri-cli` 2.13.0. The released installer: 2026-12-19, core v0.93.0 in Windows Sandbox on Windows 10.
