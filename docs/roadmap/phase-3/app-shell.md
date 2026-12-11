# App shell

Add the Tauri app that starts the bridge with `--window`, shows an empty page, and stays in the tray, with its build script. Part of [phase 3](README.md).

## Tasks

1. **App package.** Add `packages/core/app/` as an npm workspace, with `ui/index.html` as the empty page, and `@tauri-apps/cli` to the root dev dependencies. Add `npm run app` at the root, which runs `tauri dev` in the workspace.

   Add `src-tauri/` from the spike in [tauri-window.md](../../findings/tauri-window.md#method), with its release profile. Each task adds the crates and features that it uses. Pin Rust 1.100 in `rust-toolchain.toml` and in `rust-version`, and commit `Cargo.lock`, resolved with no fallback.

   The window comes from `tauri.conf.json`, with `--disable-gpu` in its `additionalBrowserArgs`. Ignore `src-tauri/target/` and `src-tauri/gen/`.

   `beforeDevCommand` and `beforeBuildCommand` run `npm run app:prepare`, which copies `ui/index.html` to `ui/dist/`, the `frontendDist`. Commit: `chore(core): add the bridge window app's package`.
2. **Sidecar.** Make `npm run app:prepare` also run `build:exe` and copy the executable to `src-tauri/binaries/` under its target name, and ignore that folder. Give `beforeDevCommand` `wait`, so the Rust build copies the new sidecar.

   Run `tauri dev` with `--no-dev-server`, so the page has the installed app's origin, which the control API allows. Fix the executable's start, which the Agent SDK's `import.meta.url` stops.

   Start the bridge sidecar with `--window`. A debug build also passes `--config` with `tmp/sentient-systems.yaml` at the repo root, the file that `npm run dev` uses. A release build passes no `--config`, so the bridge reads the file next to it.

   Read the bridge's stdout line by line for the one that starts with `READY`, and test its parsing. Give the page the address through the `bridge_address` command and the `bridge-ready` event. When the bridge exits, the app exits. Commit: `feat(core): add the bridge window app`.
3. **Tray.** Add the tray icon with **Open** and **Quit**. Closing the window keeps the app in the tray. **Open** builds the window from the same `tauri.conf.json` entry, so it keeps `--disable-gpu`.

   **Quit** writes `quit` to the bridge's stdin, and kills it if it hasn't exited in 5 seconds. Commit: `feat(core): keep the bridge window app in the tray`.

## Done when

- `npm run app` opens the window, the tray icon appears, and the bridge writes its log to `tmp/logs/`.
- Closing the window leaves the bridge running. **Open** brings the window back, and its WebView2 browser process has `--disable-gpu` on its command line.
- **Quit** stops the bridge within 5 seconds, and no bridge or `msedgewebview2` process remains.

## Record

- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md): in the app's part, the debug build's `--config`. In build and release, the app's workspace, `npm run app` with no dev server, `npm run app:prepare` in the before commands, `tauri build` from the npm CLI, and Rust 1.100.
- [findings/build-tooling.md](../../findings/build-tooling.md): the Agent SDK's `import.meta.url`, which the sidecar needs to start.
- [findings/tauri-window.md](../../findings/tauri-window.md): in the toolchain, Rust 1.100 with no fallback and the `tauri` version it resolves. Answer question 2 with the **Open** and **Quit** checks, and renumber the question that [installer.md](installer.md) cites.
- [packages/core/README.md](../../../packages/core/README.md): add `app/`, with its own README.
