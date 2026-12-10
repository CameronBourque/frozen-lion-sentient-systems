# App shell

Add the Tauri app that starts the bridge with `--window`, shows an empty page, and stays in the tray, with its build script. Part of [phase 3](README.md).

## Tasks

1. **App package.** Add `packages/core/app/` as an npm workspace, with `@tauri-apps/cli` as a dev dependency and `ui/index.html` as the empty page. Add `npm run app` at the root, which runs `tauri dev` in the workspace.

   Add `src-tauri/` from the spike in [tauri-window.md](../../findings/tauri-window.md#method), with the spike's dependencies and release profile. Pin Rust 1.100 in `rust-toolchain.toml` and in `rust-version`, and commit `Cargo.lock`, resolved with no fallback.

   The window comes from `tauri.conf.json`, with `--disable-gpu` in its `additionalBrowserArgs`. Ignore `src-tauri/target/`, `src-tauri/binaries/`, and `ui/dist/`.

   `beforeDevCommand` and `beforeBuildCommand` run `npm run app:prepare`, which runs `build:exe`, copies the executable to `src-tauri/binaries/` under its target name, and copies `ui/index.html` to `ui/dist/`, which is `frontendDist`. Commit: `chore(core): add the bridge window app's package`.
2. **Sidecar.** Start the bridge sidecar with `--window`. A debug build also passes `--config` with `tmp/sentient-systems.yaml` at the repo root, the file that `npm run dev` uses. A release build passes no `--config`, so the bridge reads the file next to it.

   Read the bridge's stdout line by line for the one that starts with `READY`, and test its parsing. Give the page the address through the `bridge_address` command and the `bridge-ready` event. When the bridge exits, the app exits. Commit: `feat(core): add the bridge window app`.
3. **Tray.** Add the tray icon with **Open** and **Quit**. Closing the window keeps the app in the tray. **Open** builds the window from the same `tauri.conf.json` entry, so it keeps `--disable-gpu`.

   **Quit** writes `quit` to the bridge's stdin, and kills it if it hasn't exited in 5 seconds. Commit: `feat(core): keep the bridge window app in the tray`.

## Done when

- `npm run app` opens the window, the tray icon appears, and the bridge writes its log to `tmp/logs/`.
- Closing the window leaves the bridge running. **Open** brings the window back with no WebView2 GPU process.
- **Quit** stops the bridge within 5 seconds, and no bridge or `msedgewebview2` process remains.

## Record

- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md): in the app's part, the debug build's `--config`. In build and release, the app's workspace, `npm run app`, `npm run app:prepare` in the before commands, `tauri build` from the npm CLI, and Rust 1.100.
- [findings/tauri-window.md](../../findings/tauri-window.md): in the toolchain, Rust 1.100 with no fallback and the `tauri` version it resolves. Answer question 2 with the **Open** and **Quit** checks, and renumber the question that [installer.md](installer.md) cites.
- [overview.md](../../overview.md#parts): add `packages/core/app`.
