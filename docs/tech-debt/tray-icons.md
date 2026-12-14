# Extra tray icons

The Windows tray often shows more than one icon for the bridge window app at once, though one app is running or none is.

This debt blocks no phase or step.

## Now

- `build` in `packages/core/app/src-tauri/src/tray.rs` builds one tray icon at startup. The app never removes it: it ends through `handle.exit` in `packages/core/app/src-tauri/src/bridge.rs` when the bridge exits, and relies on the icon going with the process.
- Windows removes a tray icon only when its program removes it. An icon left by a program that ended stays drawn until the pointer passes over it.
- During development the app is often stopped by ending its process, as `Stop-Process` or a stopped `npm run app` does, so it gets no chance to remove the icon.
- Nothing stops a second copy of the app from starting. A second copy builds its own tray icon and starts its own bridge.
- On 2026-12-14 the tray showed two of the app's icons during a run of `npm run app`, after earlier copies were stopped by ending their processes. Whether they were left icons or running copies wasn't checked.

## Proposal

Find which cause it is first, then fix that cause:

- If the extra icons vanish when the pointer passes over them, they were left by ended copies. Remove the icon before every exit the app makes itself: Quit, and the bridge's exit. An ended process can't remove its icon, so a stopped dev run can still leave one, and the docs say so.
- If a second copy is running, allow one copy. Tauri's single-instance plugin, `tauri-plugin-single-instance`, can send a second launch to the first copy, which shows its window, and the second copy then exits before it starts a bridge.

## Questions

- Do the extra icons vanish when the pointer passes over them?
- Does Tauri 2 remove the tray icon on `AppHandle::exit`, or does the app have to drop it first?
- Should a second launch open the first copy's window, or say that one is running?

## Done when

After Quit, after the bridge exits, and after a second launch, the tray shows one icon for each running copy of the app, and at most one copy runs.
