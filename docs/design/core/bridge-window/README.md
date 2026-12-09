# Bridge window

How you set up, start, stop, and watch an agent in a window instead of a terminal. A Tauri app shows the window and starts the bridge as its sidecar. The window and the console both drive the bridge through one control layer. Part of the [bridge](../bridge.md).

| File | Covers |
| --- | --- |
| [control.md](control.md) | The control layer that the window and the console share, and the localhost API that serves it to the window |
| [setup.md](setup.md) | The applied setup that the next start plays, the setup form over the setup module, the API key, and the ChatGPT sign-in |
| [runs.md](runs.md) | How **Start**, **Stop**, and **Quit** start, end, and resume runs |
| [limits.md](limits.md) | The turn count and spending limits that you set for a session, and what the session counts toward them |
| [status-view.md](status-view.md) | What the window shows while a run plays |
| [launch.md](launch.md) | The order the bridge launches in, and which front end starts a run at once or exits after a stop |
| [console.md](console.md) | The console's status line, keys, and **Limits** menu |
| [full-screen-console.md](full-screen-console.md) | The console on the terminal's whole screen: the log pane, the bars, the menus in a box, and the fallback to the line console |

## Parts

The bridge window has three parts:

- **The bridge**, the same executable that runs alone today. With `--window`, it serves the [control API](control.md#control-api) on localhost and prints its address on stdout, in place of the console menus.
- **The app**, a Tauri 2 program in `packages/core/app/src-tauri/`. Its Rust code only starts the bridge as a [sidecar](../../../glossary/core.md), passes its address to the page, and handles the window, the tray icon, and quitting. It holds no game or model logic.
- **The page**, plain HTML, CSS, and TypeScript in `packages/core/app/ui/`, which esbuild bundles. It talks to the bridge directly over the control API.

The bridge does the work and the window only shows it. So you can close the window during a run, and the bridge keeps playing with the app in the tray.

## Look

The window uses the dark blue and gold of the spike in `docs/findings/tauri-window.md`, with system fonts and no frontend framework. It draws its own shapes and colors, not the game's art, which Firaxis's terms cover.

The webview starts with `--disable-gpu` in its browser arguments.

## Build and release

- The app builds with `cargo tauri build`, after `npm run build:exe` builds the bridge into `src-tauri/binaries/` under the sidecar's target name.
- Rust is pinned in `rust-toolchain.toml`. CI runs `cargo fmt --check` and `cargo clippy` in the lint job, and builds the app on `windows-latest`.
- The release uploads the app's NSIS installer beside the bare bridge executable. [distribution.md](../../distribution.md) says what each one is for.

## Decisions

| Decision | Reason |
| --- | --- |
| A Tauri app shows the window | It uses the OS's own webview, so the app is 7.8 MB and runs no second browser. It builds installers for Windows, macOS, and Linux, and it has an updater and a tray. Electron ships its own Chromium and Node, so the game has less memory |
| The bridge runs as the app's sidecar, unchanged in TypeScript | All the bridge's logic and tests stay in one language. Rust only starts the bridge and handles the window, so it needs little code and few tests |
| Closing the window keeps the bridge and the app in the tray | Every WebView2 process exits, which gives the game back about 100 MB, as the [finding](../../../findings/tauri-window.md#results) measured, and the run goes on. Quitting is a separate, explicit choice |
| The webview starts with `--disable-gpu` | The page is static text, and the game needs the GPU. The flag cut the window's memory from about 165 MB to about 100 MB in the [finding](../../../findings/tauri-window.md#results) |
| Plain HTML, CSS, and TypeScript, with no frontend framework | The page has a few screens and one event stream. A framework adds memory, a build step, and updates to keep up with |
| The installer and the bare executable both ship | Most users want the window. Headless runs, live tests, and `--mcp` need no window and no Rust |
