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

  The feed kept its lists through a reopen from the tray and an exit to the main menu, and a load emptied them. With `logLevel: info`, **Agent actions** was off with its reason. A **Logs** tab chosen after a reopen showed its oldest record, until each list kept its place, as [page/feed.md](../../../design/core/bridge-window/page/feed.md#feed-frame) says.

Where the results live:

- The header, the buttons, the feed, and its frame are in [design/core/bridge-window/page/header.md](../../../design/core/bridge-window/page/header.md) and [page/feed.md](../../../design/core/bridge-window/page/feed.md). The `feed` event is in [control-api.md](../../../design/core/bridge-window/control/control-api.md), and the log level in the status is in the [control layer](../../../design/core/bridge-window/control/README.md).
- The bridge modules the page imports are in [status-summary.md](../../../design/core/bridge-window/control/status-summary.md), and the feed is in the [glossary](../../../glossary/core.md).
- The styles and the saved setup flag are in [design/core/bridge-window/README.md](../../../design/core/bridge-window/README.md) and [launch.md](../../../design/core/bridge-window/launch.md#saved-setup).

## Window sidebar

Pull request: feat(core): add the bridge window sidebar.

It added the sidebar beside the feed, with the **Setup** and **Limits** frames, and the fields that change the limits.

- **Sidebar.** The close button hides the sidebar, and the pointer at the window's left edge, or the keyboard's focus, shows a sliver with the open button. The page keeps whether the sidebar is hidden, and the feed's tab, in `localStorage`.
- **Frames.** Each frame takes the status as the header and the feed do. The run buttons and the frames' buttons set themselves from their action with one helper, `actionButton`, so a button that doesn't act is off with the action's reason.
- **Setup frame.** It shows the applied setup from the status summary's setup part. **Edit** stays off until [Window setup](../window-setup.md) adds the form.
- **Limits frame.** Each limit shows its value from the limit rows, which the console's **Limits** menu shares, with a mark and **Reset to default** on each override.
- **Change limits.** It opens a field for each limit. A session limit's field starts at what is left of it, and only changed fields are sent with **Use for this session** or **Save as default**.
- **Refusals.** A refused value shows its limit's rule under its field, in the window and the console, in place of the config file's message.
- **Shared modules.** The run modes moved to `src/model/run-modes.ts`, and the limit rows to `src/control/limit-rows.ts`, which the page bundles.
- **Live run.** On 2026-12-12, with `gpt-6.2-sol` on a ChatGPT plan, a turn count of 1 set in the sidebar showed in the header as 0 / 1. The run played one turn and stopped with "The session played its turn count of 1", and the header showed 1 / 1 in color.

  With the sidebar hidden, the feed took the window's width and kept its newest record in view, and the sidebar and the **Agent actions** tab stayed as they were after a relaunch. The feed held no records after the relaunch, since the bridge's lists start at its launch.

Where the results live:

- The sidebar, its frames, the limit fields, and the saved choices are in [design/core/bridge-window/page/sidebar.md](../../../design/core/bridge-window/page/sidebar.md) and [page/frames.md](../../../design/core/bridge-window/page/frames.md).
- The limit rows and their rules are in [design/core/bridge-window/control/limits.md](../../../design/core/bridge-window/control/limits.md#limit-rows), and the run modes are in [design/core/run-modes/modes.md](../../../design/core/run-modes/modes.md).
