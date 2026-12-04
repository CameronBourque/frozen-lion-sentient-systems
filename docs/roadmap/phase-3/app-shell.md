# App shell

Add the Tauri app that starts the bridge with `--window` and shows an empty page, with its build and CI. Part of [phase 3](README.md).

## Tasks

1. **Tauri project.** Add `packages/core/app/src-tauri/` from the spike in [tauri-window.md](../../findings/tauri-window.md#method). It starts the bridge sidecar with `--window` and reads its `READY` line.

   It gives the page the bridge's address through the `bridge_address` command and the `bridge-ready` event, and keeps the app in the tray when the window closes.

   **Quit** writes `quit` to the bridge's stdin, and kills it if it hasn't exited in 5 seconds. Commit: `feat(core): add the bridge window app`.
2. **Webview and Rust pins.** Start the webview with `--disable-gpu` through the window's `additionalBrowserArgs`. Add `rust-toolchain.toml` for Rust 1.84, and commit `Cargo.lock` resolved with `CARGO_RESOLVER_INCOMPATIBLE_RUST_VERSIONS=fallback`.

   Commit: `chore(core): pin Rust and the app's crates`.
3. **Build script.** Add `npm run app`, which runs `build:exe`, copies the executable to `src-tauri/binaries/` under the sidecar's target name, and runs `cargo tauri dev`. Commit: `chore(core): add the npm run app script`.
4. **CI and rules.** Add `cargo fmt --check` and `cargo clippy -- -D warnings` to the `lint` job, and a `windows-latest` job that runs `cargo build`. Add a Rust section to [rules/code.md](../../rules/code.md). Commit: `ci: check and build the bridge window app`.

## Done when

`npm run app` opens the window, the tray icon appears, and closing the window leaves the bridge running. CI passes on the pull request.

## Record

- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md): name `npm run app` in build and release.
- [overview.md](../../overview.md#parts): add `packages/core/app`.
