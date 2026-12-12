# Phase 3: window screen steps

The finished steps of [phase 3](../README.md) that build what the bridge window shows, on the [window base](window.md). The step table's `#` column sets their order.

## Window main screen

Pull request: feat(core): show the run in the bridge window.

It gave the bridge window its main screen, the second half of the step split at the [window page](window.md#window-page): a header with the run buttons, and a feed of the current game's newest records.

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
