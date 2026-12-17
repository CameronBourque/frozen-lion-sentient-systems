# Extra tray icons

The Windows tray often shows more than one icon for the bridge window app at once, though one app is running or none is.

This debt blocks no phase or step.

## Now

- `build` in `packages/core/app/src-tauri/src/tray.rs` builds one tray icon at startup, and `tauri.conf.json` declares none, so one running copy shows one icon.
- Every exit the app makes itself goes through `handle.exit` in `packages/core/app/src-tauri/src/bridge.rs`: Quit, the bridge's exit, and the start error's message box.
- In Tauri 2.13, `AppHandle::exit` ends the event loop, which runs `cleanup_before_exit`. It clears the tray icons, and dropping one on Windows removes it. So the app's own exits leave no icon.
- Windows removes a tray icon only when its program removes it. An icon left by a program that ended stays drawn until the pointer passes over it.
- Ctrl+C in the terminal that runs `npm run app` quits through `bridge::quit`, from a handler that `quit_on_ctrl_c` in `src/main.rs` sets, so it leaves no icon. Its lines go through `say!`, which drops a write to the closed stderr instead of panicking.
- `tauri dev` ends the app at once to restart it after each change to `src-tauri/`, which leaves one.
- On 2026-12-16 the extra icons vanished when the pointer passed over them, and Ctrl+C, before its handler, left one. The extras came from dev runs ended at once, often by an agent that rebuilt the app.
- On 2026-12-16, under `npm run app`, a test build with a Ctrl+C handler that called `handle.exit` ran the handler, then Tauri's exit event 1 ms later. So the app can catch Ctrl+C and exit through the event loop.
- One copy of the app runs, through `tauri-plugin-single-instance`. A second launch shows the first copy's window through `window::show` in `src/window.rs`, and exits before it starts a bridge.
- The window's **Main menu** has **Quit**, which invokes the app's `quit_app` command, and the command calls `bridge::quit` as the tray's **Quit** does.

## Proposal

Make every way the app ends go through `bridge::quit`, which asks the bridge to quit and ends the app on its exit: the tray's **Quit**, a **Quit** on the window's **Main menu**, and Ctrl+C.

Allow one copy, and send a second launch to the first copy's window. A process that is killed, as a `tauri dev` restart does, can't remove its icon, so the docs say so.

## Tasks

1. **One copy.** Add `tauri-plugin-single-instance`, registered first. A second launch shows the first copy's window, and exits before it starts a bridge. Commit: `fix(core): run one copy of the bridge window app`.
2. **Ctrl+C.** Add a Ctrl+C handler that calls `bridge::quit`, so the run stops, the bridge exits, and the app's exit removes the icon. The quit flag also keeps the start error's message box away when Ctrl+C comes before the bridge is ready.

   Check under `npm run app` that Ctrl+C leaves no icon. Commit: `fix(core): quit the bridge window app on Ctrl+C`.
3. **Main menu Quit.** Add a `quit_app` command to the app that calls `bridge::quit`, and a **Quit** button on the window's **Main menu** that calls it.

   The button follows the `quit` [action](../design/core/bridge-window/control/actions.md), and matches the **Quit** row of the console's **Main menu**. Commit: `feat(core): quit from the bridge window's main menu`.
4. **Close the debt.** Move the decisions into [bridge-window/README.md](../design/core/bridge-window/README.md) and [page/screens.md](../design/core/bridge-window/page/screens.md), with the icon that a killed dev run leaves. Delete this file and its index row. Commit: `docs: close the tray icon debt`.

## Done when

After Quit from the tray or the window, after the bridge exits, after Ctrl+C under `npm run app`, and after a second launch, the tray shows one icon for each running copy of the app, and at most one copy runs.
