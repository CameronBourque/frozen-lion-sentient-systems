# App

The Tauri app that shows the bridge window. It holds no game or model logic.

Design: [docs/design/core/bridge-window/](../../../docs/design/core/bridge-window/README.md). Spike: [docs/findings/tauri-window/window.md](../../../docs/findings/tauri-window/window.md).

## Layout

| Folder | Holds |
| --- | --- |
| `src-tauri/` | The Rust app, its `tauri.conf.json`, and its Rust and crate pins. Its `test/` holds the Rust tests, as [testing.md](../../../docs/rules/testing.md) says |
| `ui/` | The page: `index.html`, the CSS in `styles/`, and the TypeScript in `src/`. `ui/dist/` is what the app shows, and git ignores it |
| `scripts/` | Dev tools for the app. They don't ship, and coverage doesn't count them |

## Scripts

Run each script from the repo root with `npm run <script> --workspace packages/core/app`, or from this folder with `npm run <script>`. The repo root has `npm run app` too.

- **`app`.** Builds the app in debug and opens the window with `tauri dev --no-dev-server`. The bridge runs with the config file `tmp/sentient-systems.yaml` at the repo root, as for `npm run dev`, and its lines show in the terminal.

  Closing the window keeps the app in the tray, where **Open** brings the window back and **Quit** stops the bridge and the app.

  It needs the Rust that `src-tauri/rust-toolchain.toml` names. To install it, run `rustup toolchain install` in `src-tauri/`.
- **`app:prepare`.** Builds the page into `ui/dist/`, and the bridge executable into `src-tauri/binaries/` as the sidecar. Tauri runs it before each dev run and build. See `scripts/prepare.mjs`.
- **`check`.** Runs `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, and `cargo test` in `src-tauri/`, so rustup picks the pinned Rust. The CI `app` job runs it.

  Clippy and the tests compile the app, so run `app:prepare` or `app` once first.
