# Phase 3: window screen steps

The finished steps of [phase 3](../README.md) that build what the bridge window shows, on the [window base](window.md). The step table's `#` column sets their order.

## Window main screen

Pull request: feat(core): show the run in the bridge window.

It gave the bridge window its main screen, the second half of the step split at the [window page](window.md#window-page): a header with the run buttons, and a feed of the current game's newest records.

- **Header and buttons.** The header lays out the status summary's parts, with a reached limit in color. **Start**, **Pause**, **Resume**, and **Stop** follow the status's actions, and a refused call shows its errors beside them until the next status event.
- **Feed.** The bridge keeps the newest 500 agent actions and 500 other records, and a `LOAD_READY` line empties both. `src/control/views/feed-lists.ts` splits the records into lists for the bridge and the page alike, and `src/log-levels.ts` gives the page the level order.
- **Feed frame.** **Agent actions** and **Logs** each follow the newest record while scrolled to the bottom. Below `decisions`, **Agent actions** is off and the frame shows **Logs**.
- **Styles.** The page's CSS split into `ui/styles/`, which esbuild bundles into one style sheet.
- **Saved setup.** Debug builds of the app pass `--saved-setup`, which applies the config file's model until window setup removes it.
- **Live run.** On 2026-12-12, with `gpt-6.2-sol` on a ChatGPT plan, the window started, paused, resumed, and stopped runs, and a start resumed the turn. Each action showed as it was logged, a failed one in color, and the header counted 115,323 tokens.

  The feed kept its lists through a reopen from the tray and an exit to the main menu, and a load emptied them. With `logLevel: info`, **Agent actions** was off with its reason. A **Logs** tab chosen after a reopen showed its oldest record, until each list kept its place.

  [page/feed/frame.md](../../../design/core/bridge-window/page/feed/frame.md#feed-frame) says how each list keeps its place.

Where the results live:

- The header, the buttons, the feed, and its frame are in [design/core/bridge-window/page/header.md](../../../design/core/bridge-window/page/header.md) and [page/feed/](../../../design/core/bridge-window/page/feed/README.md). The `feed` event is in [control-api/events.md](../../../design/core/bridge-window/control/control-api/events.md), and the log level in the status is in the [control layer](../../../design/core/bridge-window/control/README.md).
- The bridge modules the page imports are in [status-summary.md](../../../design/core/bridge-window/control/status-summary.md), and the feed is in the [glossary](../../../glossary/core.md).
- The styles and the saved setup flag are in [design/core/bridge-window/README.md](../../../design/core/bridge-window/README.md) and [launch.md](../../../design/core/bridge-window/launch.md#saved-setup).

## Window sidebar

Pull request: feat(core): add the bridge window sidebar.

It added the sidebar beside the feed, with the **Setup** and **Limits** frames, and the fields that change the limits.

- **Sidebar.** The close button hides the sidebar, and the pointer at the window's left edge, or the keyboard's focus, shows a sliver with the open button. The page keeps whether the sidebar is hidden, and the feed's tab, in `localStorage`.
- **Frames.** Each frame takes the status as the header and the feed do. The run buttons and the frames' buttons set themselves from their action with one helper, `actionButton`, so a button that doesn't act is off with the action's reason.
- **Setup frame.** It shows the applied setup from the status summary's setup part. **Edit** stays off until [Window setup](#window-setup) adds the form.
- **Limits frame.** Each limit shows its value from the limit rows, which the console's **Limits** menu shares, with a mark and **Reset to default** on each override.
- **Change limits.** It opens a field for each limit. A session limit's field starts at what is left of it, and only changed fields are sent with **Use for this session** or **Save as default**.
- **Refusals.** A refused value shows its limit's rule under its field, in the window and the console, in place of the config file's message.
- **Shared modules.** The run modes moved to `src/model/run-modes.ts`, and the limit rows to `src/control/views/limit-rows.ts`, which the page bundles.
- **Live run.** On 2026-12-12, with `gpt-6.2-sol` on a ChatGPT plan, a turn count of 1 set in the sidebar showed in the header as 0 / 1. The run played one turn and stopped with "The session played its turn count of 1", and the header showed 1 / 1 in color.

  With the sidebar hidden, the feed took the window's width and kept its newest record in view, and the sidebar and the **Agent actions** tab stayed as they were after a relaunch. The feed held no records after the relaunch, since the bridge's lists start at its launch.

Where the results live:

- The sidebar, its frames, the limit fields, and the saved choices are in [design/core/bridge-window/page/sidebar.md](../../../design/core/bridge-window/page/sidebar.md) and [page/frames.md](../../../design/core/bridge-window/page/frames.md).
- The limit rows and their rules are in [design/core/bridge-window/control/limits.md](../../../design/core/bridge-window/control/limits.md#limit-rows), and the run modes are in [design/core/run-modes/modes.md](../../../design/core/run-modes/modes.md).

## Window main menu

Pull request: feat(core): choose the connection in the bridge window.

It gave the window the **Main menu**, which chooses the built-in agent or MCP at each launch, a **Connection** frame that switches between them, and the MCP configuration with **Copy**.

- **Screens.** The connection in the status picks the screen: the **Main menu** with none, and the run's screen with the built-in agent or MCP. Every screen stays hidden until the first status, so a reopen during a run doesn't show the **Main menu** first.
- **Main menu.** **Built-in agent** and **MCP** follow the `connect` action, each with a line on what plays the turns. The Main menu and the **Connection** frame name each connection from one table.
- **Connection frame.** The sidebar's first frame names the connection and switches to the other one, off with "A run plays" during a run.
- **Frames per connection.** The sidebar holds **Connection**, **Setup**, and **Limits** for the built-in agent, and **Connection** and **MCP configuration** for MCP. Every frame is drawn once, so the limit fields keep what was typed across a switch.
- **MCP configuration.** A tab for each file type, starting on JSON, a list of shapes where a file type has more than one, the clients that read the shape, and **Copy**. While the server starts or fails, a sentence says so.
- **MCP header.** The status summary gained the connection and the game link. With MCP, the header shows the turn and the game link, and one **Stop**, which returns to the **Main menu**.
- **Saved setup.** `--saved-setup` no longer chooses the connection. It applies the saved model once, at the first choice of the built-in agent.
- **Docs.** The window's design split into [design/core/bridge-window/page/](../../../design/core/bridge-window/page/README.md), one file for each view.
- **Live run.** On 2026-12-13, in a new game, the window switched to MCP and showed turn 1 with the game connected. The copied JSON matched the repo's `.mcp.json`, and Claude Code connected with it. It founded a city, set research and production, and ended turn 1.

  Each action showed in **Agent actions** with its reason, and the header showed turn 2. The switch back to the built-in agent applied the saved model, and **Start** was on. With no saved setup, **Start** stays off until there is one, which [Window setup](#window-setup) checks once the flag is gone.

Where the results live:

- The screens and the **Main menu** are in [page/screens.md](../../../design/core/bridge-window/page/screens.md), the MCP header and its **Stop** in [page/header.md](../../../design/core/bridge-window/page/header.md), and the frames for each connection in [page/sidebar.md](../../../design/core/bridge-window/page/sidebar.md) and [page/frames.md](../../../design/core/bridge-window/page/frames.md).
- The connection and the game link in the summary are in [status-summary.md](../../../design/core/bridge-window/control/status-summary.md), and the saved setup flag is in [launch.md](../../../design/core/bridge-window/launch.md#saved-setup).

## Window setup

Pull request: feat(core): set up the agent in the bridge window.

It gave the window a setup form over the feed, with the run mode, the provider, its API key or sign-in, the model, and the effort, and made every window launch apply the saved setup.

- **Form.** **Set up** and **Edit** open the form in the feed's place, with **Save** and **Cancel**. Its rules live in `packages/core/bridge/src/control/views/setup.ts`, apart from its drawing. The form holds no limits, since the **Limits** frame sets them.
- **API key.** In API key mode, the form shows the key the provider plays on, masked, with an eye button inside the box. A changed key goes to the bridge when the focus leaves, and the model list then tests it. A failed list shows under the key, and the fields ask for a valid key.
- **Cost limits.** The status says whether the applied model has a price, and the **Limits** frame and the console's **Limits** menu show the cost limits only when it does.
- **Sign-in.** In the subscription token mode, the form shows the provider's sign-in button with the keep checkbox, or **Sign in again** once signed in. The status carries the last sign-in's failure, so the form shows why one failed after the browser.
- **Saved setup.** `--saved-setup` is gone. Every window launch applies the config file's saved setup at the first choice of the built-in agent, and applies nothing with none saved. With no setup applied, the form starts on the saved one.
- **Follow-ups.** The Agent SDK mode's plan login choice was tech debt, since [fixed](../../../design/core/bridge-window/page/setup-form.md#plan-login), and so were the keep checkbox, which took effect only with a sign-in, since [fixed](../../../design/core/bridge-window/page/setup-form.md#sign-in), and extra tray icons, since [fixed](../../../design/core/bridge-window/README.md#parts). Remembering the connection at launch is the [saved connection](launch.md#saved-connection) step.
- **Live checks.** On 2026-12-14, the window saved a ChatGPT setup's effort to the config file, showed a made-up key's 401 under the key field without saving it, signed in again on kept tokens, and applied the saved setup at launch with **Start** on.

  With no model saved and no API key, a switch from MCP to the built-in agent left **Start** off until the form saved a setup. The form then set up an API key model, and the config file held the key and the model. With a ChatGPT plan, the window signed in and played a turn.

Where the results live:

- The form, its fields, the API key, and the sign-in are in [page/setup-form.md](../../../design/core/bridge-window/page/setup-form.md), and the cost limits in [control/limits.md](../../../design/core/bridge-window/control/limits.md).
- The held key, the sign-in's state, and the reads the form uses are in [control/setup.md](../../../design/core/bridge-window/control/setup.md) and [control/control-api/README.md](../../../design/core/bridge-window/control/control-api/README.md).
- The saved setup at launch is in [launch.md](../../../design/core/bridge-window/launch.md#saved-setup).
