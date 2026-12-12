# Phase 3: window steps

The finished steps of [phase 3](../README.md) that build the bridge window. The step table's `#` column sets their order.

## Window routes

Pull request: feat(core): set up the agent over the control API.

It served the window's setup over the control API: the setup options, the sign-ins, and the model list as `GET` routes with their input in the query, and the setup, the API key, the connection, the **Main menu**, the sign-in, and saved limits as `POST` routes.

- **Model lists.** The control layer reads each model list and keeps it for 5 minutes, so the picker's menu or the window's form and the setup they apply fetch it once. That fixed the tech debt of one list fetch for each pick.
- **API key.** `setApiKey` holds a typed key in memory, so the provider is ready and its models list. A saved setup writes its own provider's held key to the config file, and no log record holds the key.
- **Sign-in.** `POST /sign-in` replies once the sign-in waits, not once the browser comes back. A refusal comes before the wait, and a sign-in that fails or throws logs `sign_in_failed` with its reason, which the picker no longer warns with.
- **Results.** Every control call that can refuse returns a `ControlResult` with `errors`, and a refused setup also names the field each error is about. A request that throws gets 500, and the bridge keeps serving.

Where the results live:

- The routes and their decisions are in [design/core/bridge-window/control/control-api.md](../../../design/core/bridge-window/control/control-api.md), and the calls and `ControlResult` in [design/core/bridge-window/control/README.md](../../../design/core/bridge-window/control/README.md#calls).
- The model lists, the API key, and the sign-in are in [design/core/bridge-window/control/setup.md](../../../design/core/bridge-window/control/setup.md#model-lists), and a typed key in [design/core/bridge/settings.md](../../../design/core/bridge/settings.md).
- A test sets up an API key model over HTTP for a provider with no key, switches to MCP and back, and saves a limit. The config file then holds the key, the model, and the limit, with its comments kept. A setup applied without `save` leaves the file as it was.
- Other tests cover each route and its shape errors, the kept lists and their expiry, the held key and a save that fails, and a sign-in that fails, throws, or is refused before it waits.

## App shell

Pull request: feat(core): add the bridge window app shell.

It added the Tauri app in `packages/core/app/`, which starts the bridge as its sidecar with `--window`, shows an empty page, and stays in the tray.

- **Package and build.** `npm run app` runs `tauri dev --no-dev-server` from the Tauri CLI in the root dev dependencies, and Tauri waits for `npm run app:prepare` before each dev run and build. Rust 1.100 is pinned, and `Cargo.lock` resolves `tauri` 2.13.0 with no fallback.
- **Sidecar.** The app reads the bridge's `READY` line and gives the page the address through the `bridge_address` command and the `bridge-ready` event. A debug build passes the repo's `tmp/sentient-systems.yaml`, and the app exits when the bridge does.
- **Tray.** Closing the window keeps the app and the bridge in the tray. **Open** builds the window again from its `tauri.conf.json` entry, and **Quit** writes `quit` to the bridge's stdin and kills it after 5 seconds.
- **Bridge executable.** The executable exited at once, because the Agent SDK passes `import.meta.url` to `createRequire` and the CJS bundle has none. `build-exe.mjs` defines it, and `npm run smoke:exe` now starts the built executable in CI and in the release workflow.

Where the results live:

- The app's parts, its build, and its decisions are in [design/core/bridge-window/README.md](../../../design/core/bridge-window/README.md), and the app's scripts in [packages/core/app/README.md](../../../../packages/core/app/README.md).
- The toolchain and the tray checks are in [findings/tauri-window.md](../../../findings/tauri-window.md#what-we-know-now), and the `import.meta.url` fix in [findings/build-tooling.md](../../../findings/build-tooling.md#what-we-know-now).
- A local run opened the window, wrote the bridge's log to `tmp/logs/`, and kept the bridge running with the window closed.

  **Open** brought the window back with `--disable-gpu`, and **Quit** stopped the bridge with code 0 in 0.1 seconds, leaving no bridge or `msedgewebview2` process. The 5-second kill isn't tested.
- Rust tests cover the `READY` line's parsing and the debug build's arguments.

## App CI

Pull request: ci: check and build the bridge window app.

It checked, tested, and built the bridge window app in one `app` job on `windows-latest`, which replaced the `bridge-exe` job, and added the Rust rules.

- **One Windows job.** Clippy, the tests, and the build compile the app, which reads the page and the Windows sidecar that `npm run app:prepare` writes. The job runs `app:prepare` once, runs `smoke:exe` on the executable it built, then runs the app's `npm run check` and `cargo build --release`.
- **Test layout.** The Rust tests moved to `src-tauri/test/bridge.test.rs`, and `bridge.rs` loads them with `#[path]`, so they still reach private functions.
- **Rules.** The code rules became the [rules/code/](../../../rules/code/README.md) folder, which adds `rust.md`. `.editorconfig` indents `.rs` files with 4 spaces, as rustfmt does.
- **Times.** With no cargo cache, the pull request's `app` job took 7.5 minutes. The first run on `main` took 6 minutes 43 seconds: `npm run check` took 2 minutes 28 seconds, the release build 2 minutes 54 seconds, and saving the 895 MB cargo cache 26 seconds.

  The close-out pull request's `app` job restored that cache with a full match and took 3 minutes 23 seconds. Restoring it took 29 seconds, `npm run check` 20 seconds, and the release build 1 minute 36 seconds, most of it the LTO link.
- **Failing checks.** On throwaway commits, `clone` on an `i32` failed the `app` job in clippy with `clippy::clone_on_copy`, before the tests ran. A test that asserts `1` equals `2` passed clippy and failed the job in `cargo test`.

Where the results live:

- The `app` job, its cache, and the Rust test layout are in [rules/testing.md](../../../rules/testing.md), and the Rust rules in [rules/code/rust.md](../../../rules/code/rust.md).
- The decisions for the job, the test layout, the release build, and no Rust coverage gate are in [design/core/bridge-window/README.md](../../../design/core/bridge-window/README.md#decisions).

## Window page

Pull request: feat(core): read control events in the bridge window.

It gave the bridge window a page that type-checks, lints, and bundles, finds the bridge through the app, and reads the control events. The window main screen step was split in two, and this was its first half.

- **Status summary.** `src/control/status-summary.ts` turns a `RunStatus` into the parts a front end lays out, and the console's status lines print from it as before. It imports only `src/unset.ts` and types, so the page can bundle it.
- **Page checks.** The page has its own `tsconfig.json` with the DOM lib. Lint refuses `node:` imports and value imports of bridge modules outside a list of three, and allows type imports from the bridge.
- **Page build.** `app:prepare` bundles the page for the browser before it builds the bridge, and fails on a Node module or a package in the bundle. On throwaway imports, it refused yaml, zod, and `load-config.ts`, and allowed `status-summary.ts`.

  The CSS moved into `ui/style.css`, so the CSP allows no inline style, and the window opens at 960 by 640.
- **Bridge address and events.** `connect()` listens for `bridge-ready` before it asks `bridge_address`, and returns a request function with the URL and the token. `readEvents()` yields the events of `GET /events`.
- **Live run.** `npm run app` showed the header in gold under the new CSP. The page's console logged `Connected to the bridge, which is idle` from `GET /status`, then the first status event from `GET /events`: `idle`, with no connection chosen.

Where the results live:

- The page build and its check on the bundle, the window's size, and the CSP are in [design/core/bridge-window/README.md](../../../design/core/bridge-window/README.md).
- How the page finds the bridge and reads the events is in [design/core/bridge-window/control/control-api.md](../../../design/core/bridge-window/control/control-api.md).
- The parts, and the bridge modules the page imports, are in [design/core/bridge-window/control/status-summary.md](../../../design/core/bridge-window/control/status-summary.md). The page's lint and type check are in [rules/code/lint.md](../../../rules/code/lint.md) and [rules/code/typescript.md](../../../rules/code/typescript.md).

## Window main screen

Pull request: feat(core): show the run in the bridge window.

It gave the bridge window its main screen, the second half of the step split at the window page: a header with the run buttons, and a feed of the current game's newest records.

- **Header and buttons.** The header lays out the status summary's parts, with a reached limit in color. **Start**, **Pause**, **Resume**, and **Stop** follow the status's actions, and a refused call shows its errors beside them until the next status event.
- **Feed.** The bridge keeps the newest 500 agent actions and 500 other records, and a `LOAD_READY` line empties both. `src/control/feed-lists.ts` splits the records into lists for the bridge and the page alike, and `src/log-levels.ts` gives the page the level order.
- **Feed frame.** **Agent actions** and **Logs** each follow the newest record while scrolled to the bottom. Below `decisions`, **Agent actions** is off and the frame shows **Logs**.
- **Styles.** The page's CSS split into `ui/styles/`, which esbuild bundles into one style sheet.
- **Saved setup.** Debug builds of the app pass `--saved-setup`, which applies the config file's model until window setup removes it.
- **Live run.** On 2026-12-12, with `gpt-6.2-sol` on a ChatGPT plan, the window started, paused, resumed, and stopped runs, and a start resumed the turn. Each action showed as it was logged, a failed one in color, and the header counted 115,323 tokens.

  The feed kept its lists through a reopen from the tray and an exit to the main menu, and a load emptied them. With `logLevel: info`, **Agent actions** was off with its reason. A **Logs** tab chosen after a reopen showed its oldest record, until each list kept its place, as [status-view.md](../../../design/core/bridge-window/status-view.md#feed-frame) says.

Where the results live:

- The header, the buttons, the feed, and its frame are in [design/core/bridge-window/status-view.md](../../../design/core/bridge-window/status-view.md). The `feed` event is in [control-api.md](../../../design/core/bridge-window/control/control-api.md), and the log level in the status is in the [control layer](../../../design/core/bridge-window/control/README.md).
- The bridge modules the page imports are in [status-summary.md](../../../design/core/bridge-window/control/status-summary.md), and the feed is in the [glossary](../../../glossary/core.md).
- The styles and the saved setup flag are in [design/core/bridge-window/README.md](../../../design/core/bridge-window/README.md) and [launch.md](../../../design/core/bridge-window/launch.md#saved-setup).
