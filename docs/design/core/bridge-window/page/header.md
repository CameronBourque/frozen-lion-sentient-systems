# Header

The run's header: the status summary's fields and the run buttons, for each connection. Part of the [page](README.md).

## Header

The header shows the title, then one field for each part of the status summary, each with its label: **Model**, **Phase**, **Turn**, and a field for each session limit that shows. A limit's field shows the count over the limit, such as `41,200 / 2,000,000`, or the count alone when no limit is set.

- **Each status event.** `showHeader` in `ui/src/header.ts` replaces every field, so a part that the status drops, such as a cost limit removed, leaves the header.
- **Reached limit.** A reached limit's field has the `reached` class, which colors its value.
- **Turn.** Before a turn signal names a turn, **Turn** shows "none yet", so the fields after it don't move when one does.
- **Amounts.** Each limit's count and limit come from `SESSION_AMOUNTS` in `src/control/amounts.ts`, which the console's spend line uses too.
- **Text only.** The fields go into the page with `textContent`, so a model's id with markup in it stays text.

The fields wrap onto a second row in a window too narrow for one.

### MCP header

With MCP, the client plays the turns, so the bridge has no model, run, or session limits to show. The header shows **Turn** and **Game**, which is "connected" while the game's tuner is, and "not connected" the rest of the time. Both come from the status summary's parts.

## Run buttons

Under the fields, each button posts its call to the [control API](../control/control-api.md). Each one is on while its [action](../control/actions.md) acts, and off with the action's reason as its title the rest of the time.

- **Built-in agent.** **Start**, **Pause**, **Resume**, and **Stop**, which post their calls.
- **MCP.** One **Stop**, which posts `POST /main-menu` and follows the `main-menu` action. The client plays no run of the bridge's, so **Stop** ends the connection, the MCP server closes, and the window returns to the [**Main menu**](screens.md#main-menu).

`actionButton` in `ui/src/action-button.ts` makes each one, and the [sidebar](sidebar.md#frames)'s buttons too.

- **Drawn once.** `showRunButtons` in `ui/src/run-buttons.ts` draws every connection's buttons when the page starts. The built-in agent's show, off, until the first status. Each status event then turns them on or off, and shows the connection's buttons.
- **Main menu.** With no connection, the buttons shown last stay, since the run's screen is hidden.
- **Refusals.** A call that didn't act shows its errors beside the buttons, from `post()` in `ui/src/bridge.ts`. The next status event clears them.

## Decisions

| Decision | Reason |
| --- | --- |
| The header shows the parts of the status summary, not the player whose turn it is | The status names the turn but no player. The window plays one agent in phase 3, so the turn is the agent's |
| Each status event replaces every header field | A status is a whole snapshot. Replacing the fields leaves no field from an older status, and the header has fewer than ten |
| The turn keeps its field before the first turn signal | A field that showed up later would move the limits to its right while the user reads them |
| The page writes text with `textContent`, never markup | A model's id and, later, a log line come from outside the page. The CSP refuses inline scripts, and text keeps them from adding elements at all |
| A connection's run buttons always show, and the ones that don't act are off | A button that came and went with the phase would move the others under the pointer. A window has room for every button, unlike the console's key line, and the title on an off button says why it is off |
| Only a switch of the connection changes which buttons show | The built-in agent's runs have four calls, and MCP has one, so their buttons can't share a row. A switch happens only with no run, and the user pressed it, so no button moves under a press |
| MCP's **Stop** returns to the **Main menu** | The MCP client plays its turns when the user prompts it, so the bridge has no run to stop. Ending the connection closes the server, which stops the client's tools, and the **Main menu** chooses again |
| The MCP header shows the turn and the game link from the status summary | The console's MCP screen shows the same two, so one summary keeps them in step. A model, a phase, or a limit would describe the built-in agent, which doesn't play |
| The buttons are drawn once, and a status only turns them on or off | A button replaced on each status would lose the focus and a press in progress |
| A refusal shows until the next status event | A call is refused when the status changed before it arrived, so the reason holds only until the status changes again. The next status shows which buttons act now |
| The header's layout is private to `header.ts`, and its tests read the DOM | Only `showHeader` has an importer, and lint refuses an export that only tests import. happy-dom gives the tests the DOM that the webview has |
