# Header

The run's header: the status summary's fields, the link line, and the run buttons, for each connection. Part of the [page](README.md).

## Header

The header shows the title, then one field for each part of the status summary, each with its label: **Model**, **Phase**, **Turn**, and a field for each session limit that shows. A limit's field shows the count over the limit, such as `41,200 / 2,000,000`, or the count alone when no limit is set.

- **Each status event.** `showHeader` in `ui/src/header.ts` replaces every field, so a part that the status drops, such as a cost limit removed, leaves the header.
- **Reached limit.** A reached limit's field has the `reached` class, which colors its value.
- **Turn.** Before a turn signal names a turn, **Turn** shows "none yet", so the fields after it don't move when one does.
- **Amounts.** Each limit's count and limit come from `SESSION_AMOUNTS` in `src/control/views/amounts.ts`, which the console's spend line and the full-screen console's header use too.
- **Text only.** The fields go into the page with `textContent`, so a model's id with markup in it stays text.

The fields wrap onto a second row in a window too narrow for one.

### MCP header

With MCP, the client plays the turns, so the bridge has no model, run, or session limits to show. The header shows **Turn** alone, and the [link line](#link-line) says when the game is down.

## Link line

Under the fields, a line in the warning color, the feed's warning gold, for each [link](../control/status-summary.md) that is down, so a run that waits doesn't look stuck. It shows for both connections, and it is gone while every link answers.

- **Game.** While the game's tuner is disconnected: "Can't reach the game. The bridge connects again once the game is running."
- **Model.** A line for each agent whose failed model call waits to be made again: the agent's [label](../control/views.md#agent-label), the call's reason, and the time of the next call, in the window's own time format, such as "Dido: The openai model call failed: Overloaded. Calling again at 2:32:05 PM."
- **Paused.** A pause holds the call until **Resume**, so the line says "Calling again after Resume", with the time as the earliest.

`linkText` in `src/control/views/status-summary.ts` writes each line, for the full-screen console's header too.

`showHeader` in `ui/src/header.ts` writes the lines into `#links`, a live region, so a screen reader reads a line that comes. It adds and removes only the lines that changed, since a status comes with each model call and turn, and a line put in again would be read again.

## Run buttons

Under the fields, each button posts its call to the [control API](../control/control-api/README.md). Each one is on while its [action](../control/actions.md) acts, and off with the action's reason as its title the rest of the time.

- **Built-in agent.** **Start**, **Pause**, **Resume**, and **Stop**, which post their calls. **Stop** sends "The window stopped the run" as its reason, which the log names.
- **MCP.** No buttons. The client plays no run of the bridge's, so the row hides. The [**Connection** frame](frames.md#connection-frame)'s **Main menu** ends the connection, and the MCP server closes.

`actionButton` in `ui/src/action-button.ts` makes each one, and the [sidebar](sidebar.md#frames)'s buttons too.

- **Drawn once.** `showRunButtons` in `ui/src/run-buttons.ts` draws the buttons when the page starts. They show, off, until the first status. Each status event then turns them on or off, and hides the row with MCP.
- **Main menu.** With no connection, the row stays as it was, since the run's screen is hidden.
- **Refusals.** A call that didn't act shows its errors beside the buttons, from `call()` in `ui/src/bridge.ts`. The next status event clears them.

## Decisions

| Decision | Reason |
| --- | --- |
| The header shows the parts of the status summary, not the player whose turn it is | The status names the turn but no player. The window plays one agent in phase 3, so the turn is the agent's |
| Each status event replaces every header field | A status is a whole snapshot. Replacing the fields leaves no field from an older status, and the header has fewer than ten |
| The turn keeps its field before the first turn signal | A field that showed up later would move the limits to its right while the user reads them |
| The page writes text with `textContent`, never markup | A model's id and, later, a log line come from outside the page. The CSP refuses inline scripts, and text keeps them from adding elements at all |
| The built-in agent's run buttons always show, and the ones that don't act are off | A button that came and went with the phase would move the others under the pointer. A window has room for every button, unlike the console's key line, and the title on an off button says why it is off |
| Only a switch of the connection hides or shows the row | A switch happens only with no run, and the user pressed it, so no button moves under a press |
| MCP has no run buttons, and leaves through the **Connection** frame's **Main menu** | The MCP client plays its turns when the user prompts it, so the bridge has no run to stop. A **Stop** that went to the **Main menu** would do what the frame's button does, under a name that says something else |
| The MCP header shows the turn alone, and the link line the game | The link line names the game when it is down, for both connections, so a field for it would say it twice. A model, a phase, or a limit would describe the built-in agent, which doesn't play |
| A link shows as a line only while it is down, not as a field that is always there | A link that answers needs no words, and a field that changed only on an outage would hold room for it all the time. A line under the fields moves no field |
| Each agent's line starts with its name | Several agents can wait at once, for the same reason. The console cuts a long line at its end, so a name there could be lost |
| The model's line gives the time of the next call, not a countdown | A status comes only on a change, so a countdown would need a timer of its own. The time stays right while the window waits |
| The buttons are drawn once, and a status only turns them on or off | A button replaced on each status would lose the focus and a press in progress |
| A refusal shows until the next status event | A call is refused when the status changed before it arrived, so the reason holds only until the status changes again. The next status shows which buttons act now |
| The header's layout is private to `header.ts`, and its tests read the DOM | Only `showHeader` has an importer, and lint refuses an export that only tests import. happy-dom gives the tests the DOM that the webview has |
