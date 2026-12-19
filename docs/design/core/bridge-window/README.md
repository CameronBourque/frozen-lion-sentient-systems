# Bridge window

How you set up, start, stop, and watch an agent in a window instead of a terminal. A Tauri app shows the window and starts the bridge as its sidecar. The window and the console both drive the bridge through one control layer. Part of the [bridge](../bridge/README.md).

| File | Covers |
| --- | --- |
| [control/](control/README.md) | The control layer that the window and the console share: the session, the actions, runs, the setup, the limits, and the localhost API that serves it to the window |
| [page/](page/README.md) | What the window's page shows: the screens and the **Main menu**, the header, the feed, and the sidebar and its frames |
| [launch.md](launch.md) | The order the bridge launches in, and which front end starts a run at once or exits after a stop |
| [console/](console/README.md) | The console in a terminal: one screen of status, log lines, and keys, drawn on the full screen or printed as lines, its screens and **Main menu**, its keys, its **Limits** menu, and the fallback to the line console |

## Parts

The bridge window has three parts:

- **The bridge**, the same executable that runs alone today. With `--window`, it serves the [control API](control/control-api/README.md) on localhost and prints its address on stdout, in place of the console menus.
- **The app**, a Tauri 2 program in `packages/core/app/src-tauri/`. Its Rust code only starts the bridge as a [sidecar](../../../glossary/core.md), passes its address to the page, and handles the window, the tray icon, and quitting. It holds no game or model logic.

  One copy of the app runs, through `tauri-plugin-single-instance`. A second launch shows the first copy's window, as **Open** in the tray does, and exits before it starts a bridge.

  Every quit goes through `bridge::quit`: **Quit** in the tray, [**Quit**](page/screens.md#main-menu) on the window's **Main menu**, and Ctrl+C in the terminal that runs a debug build. The bridge's exit then ends the app, which removes its tray icon.

  A process that is ended at once can't remove its icon, so Windows draws it until the pointer passes over it. `tauri dev` ends the app that way when it restarts it after a change to `src-tauri/`.

  The app starts the bridge with `--window` and `--config`. A debug build passes `tmp/sentient-systems.yaml` at the repo root, which `npm run dev` uses too.

  A release build passes `sentient-systems.yaml` in the app's **data folder**, from Tauri's `app_data_dir`, which is `%APPDATA%\dev.sentient-systems.window` on Windows. The bridge keeps its logs, cache, memory, and sign-in in its config file's folder, so they sit there too.

  If Tauri can't find the data folder, the app says so and passes no `--config`, so the bridge keeps its files beside itself, as the bare executable does.

  The app exits when the bridge does. When the bridge can't be spawned, or exits before its `READY` line, the app first shows why in a native error box, from `tauri-plugin-dialog`.

  The box holds the spawn's error, or the bridge's last 20 lines, such as a config file with errors. The app exits once it is closed. An exit that a **Quit** asked for shows no box.
- **The page**, plain HTML, CSS, and TypeScript in `packages/core/app/ui/`, which esbuild bundles. It talks to the bridge directly over the control API.

The bridge does the work and the window only shows it. So you can close the window during a run, and the bridge keeps playing with the app in the tray.

## Look

The window uses the dark blue and gold of the spike in `docs/findings/tauri-window.md`, with system fonts and no frontend framework. It draws its own shapes and colors, not the game's art, which Firaxis's terms cover.

The styles sit in `ui/styles/`, so the CSP allows no inline style. `common.css` holds the colors and the parts every view shares, and each view has its own file, such as `header.css` and `feed.css`. `index.css` imports them in order, shared parts first.

The window opens at 960 by 640 pixels, with room for a header above the [sidebar](page/sidebar.md) and a feed, and shrinks to no less than 640 by 400. The webview starts with `--disable-gpu` in its browser arguments.

## Build and release

- `npm run app` runs `tauri dev --no-dev-server`, and the release runs `tauri build`, from the `@tauri-apps/cli` in the root dev dependencies.
- Before each, Tauri runs `npm run app:prepare` and waits for it. It builds the page into `ui/dist/` first, then the bridge into `src-tauri/binaries/` under the sidecar's target name.
- The page build copies `ui/index.html`, and esbuild bundles `ui/src/main.ts` into `main.js` for the browser and `ui/styles/index.css` into `style.css`, so the page loads one of each.

  The build fails if the bundle holds a Node module or any package, which catches a bridge module that brings in yaml or zod.
- Rust 1.100 is pinned in `src-tauri/rust-toolchain.toml`, and `Cargo.lock` pins the crates. CI runs rustfmt, clippy, the Rust tests, and the release build in one `app` job on `windows-latest`, after `app:prepare`.
- The Rust tests sit in `src-tauri/test/`, which mirrors `src/`, and each module loads its tests with `#[path]`.
- The release uploads the app's NSIS installer beside the bare bridge executable. [distribution.md](../../distribution.md) says what each one is for.

## Decisions

| Decision | Reason |
| --- | --- |
| A Tauri app shows the window | It uses the OS's own webview, so the app is 7.8 MB and runs no second browser. It builds installers for Windows, macOS, and Linux, and it has an updater and a tray. Electron ships its own Chromium and Node, so the game has less memory |
| The bridge runs as the app's sidecar, unchanged in TypeScript | All the bridge's logic and tests stay in one language. Rust only starts the bridge and handles the window, so it needs little code and few tests |
| Closing the window keeps the bridge and the app in the tray | Every WebView2 process exits, which gives the game back about 100 MB, as the [finding](../../../findings/tauri-window.md#results) measured, and the run goes on. Quitting is a separate, explicit choice |
| **Open** in the tray and a second launch build the window again from its `tauri.conf.json` entry | Closing the window destroys it, so its WebView2 processes exit. Building from the same entry keeps its size and `--disable-gpu` in one place |
| One copy of the app runs, and a second launch shows the first copy's window | A second copy would start a second bridge on the same game and add a second tray icon. A user who launches the app again, while it sits in the tray, wants its window back |
| The single-instance plugin keys the copy on the app's `identifier` | The installed app and a dev run share it, so a dev run started while the installed app runs shows the installed app's window and exits. Both would drive the one game, so only one should run |
| A bridge that can't start shows why in a native message box before the app exits | A release build has no console, so the window would close with no reason. The box needs no page, so it shows when WebView2 fails too. The bridge's own lines say what to fix, and the app doesn't read their format |
| **Quit** writes `quit` to the bridge's stdin, and kills the bridge after 5 seconds | The bridge stops its run and closes its log, as for a quit from the window. A bridge that hangs can't keep the app open. Either way, the bridge's exit ends the app, so Quit has one exit path |
| Ctrl+C quits through `bridge::quit`, from a handler set before the bridge starts | Without a handler, Ctrl+C ends the app at once, and its tray icon stays. Through `bridge::quit`, the app exits on the bridge's exit as for **Quit**, and an early Ctrl+C shows no start error |
| The webview starts with `--disable-gpu` | The page is static text, and the game needs the GPU. The flag cut the window's memory from about 165 MB to about 100 MB in the [finding](../../../findings/tauri-window.md#results) |
| The Tauri CLI comes from npm | `package-lock.json` pins its version on every machine and in CI, and npm installs it with no Rust build. `cargo install tauri-cli` builds it, and each machine keeps the version it last built |
| Tauri runs `npm run app:prepare` before each dev run and build, and waits for it | The Rust build reads the page and the sidecar, and a build that starts before them copies the old sidecar. `tauri dev` doesn't wait for its before command unless the config sets `wait` |
| `npm run app` turns off the Tauri CLI's dev server | The dev server serves the page from `http://127.0.0.1:1430`, which the control API's CORS refuses. Without it, the page comes from `http://tauri.localhost`, as in the installed app |
| A debug build passes the repo's config file | Under `tauri dev`, the bridge runs from `src-tauri/target/debug/`. Its config, logs, and cache would land there, apart from those of `npm run dev`, and `cargo clean` would delete them |
| A release build passes the config file in the app's data folder | An installed bridge sits in the install folder, which an update replaces and an uninstall removes, and which a per-machine install can't write. The data folder is the app's own, and Tauri finds it on each system |
| The page build fails on a Node module or a package in the bundle | Lint checks only the page's own imports. A bridge module the page may import could later import one that brings in yaml or zod, and the bundle would grow with no error. The page needs no package, since Tauri's API is a global |
| The page's CSS sits in a file, not in the HTML | The CSP can then refuse inline styles, so injected markup can't restyle the page |
| The CSS splits into a file for each view, and esbuild bundles them into one | Each view's rules sit beside the shared ones they build on, so a file stays small as views are added. The window still loads one style sheet, and esbuild already builds the page |
| The window opens at 960 by 640 | The spike's 720 by 360 held one header. The main screen adds the run buttons, the agent actions, and the log lines, and 960 pixels is half of a 1920 by 1080 screen, so the window fits beside a windowed game |
| Plain HTML, CSS, and TypeScript, with no frontend framework | The page has a few screens and one event stream. A framework adds memory, a build step, and updates to keep up with |
| Every Rust check runs in one Windows job after `app:prepare` | Clippy and the tests compile the app, which reads `ui/dist/` and the Windows sidecar that `app:prepare` writes. Linux would also need WebKitGTK. One job builds the executable once, for the smoke test and the sidecar |
| CI builds the release app, not the debug app | `cargo test` already compiles and links the debug app. Only the release build has the LTO profile and the Windows subsystem that ship. A warm release build took 1 minute 46 seconds on 2026-12-11, most of it the LTO link |
| The Rust tests sit in `src-tauri/test/` and load with `#[path]` | It matches the bridge's `test/` beside `src/`. A test file is a child module, so it reaches private functions and nothing turns public for a test. Cargo's `tests/` sees only a library's public items, and the app is a binary |
| The Rust code has no coverage gate | Most of it calls Tauri and the sidecar, which a test can't run without the app and the bridge. The tests cover the parsing and the arguments, and the local app run covers the rest |
| The installer and the bare executable both ship | Most users want the window. The console in a terminal and live tests need no window and no Rust |
