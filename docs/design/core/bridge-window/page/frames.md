# Frames

The frames that the [sidebar](sidebar.md) holds: **Connection**, **Setup**, and **Limits** for the built-in agent, and **Connection** and **MCP connection help** for MCP. Part of the [page](README.md).

## Connection frame

`connectionFrame` in `ui/src/connection-frame.ts` is the first frame. It names the [connection](../control/session.md#connection) under its line on what plays the turns, which the [**Main menu**](screens.md#main-menu) shows too, from `CONNECTIONS` in `src/control/views/connections.ts`. Its two buttons sit side by side, and wrap in the narrow sidebar.

- **Switch.** **Switch to MCP** under the built-in agent, and **Switch to the built-in agent** under MCP, posts the other connection to `POST /connect`. The status event that follows names the new connection, and the button switches back.
- **Main menu.** **Main menu**, beside the switch, posts `POST /main-menu` in each connection. The status event that follows has no connection, so the window shows the [**Main menu**](screens.md#main-menu). The saved connection stays, so the next launch still opens on it.
- **Action.** The switch follows the `connect` action, and **Main menu** the `main-menu` action, so each is off with "A run plays" during a run, and with the reason of a setup check or a sign-in that waits.
- **Refusals.** A refused call shows its errors under the buttons until the next status event.
- **No connection.** The run's screen hides at the **Main menu**, so the frame never shows with no connection. Until a connection is chosen, it says "None chosen", with both buttons off.

A switch keeps the applied setup, as [session.md](../control/session.md#connection) says, so a switch back to the built-in agent plays the same setup.

## MCP connection help frame

`mcpFrame` in `ui/src/mcp-frame.ts` shows the [MCP configuration](../../mcp-server/configuration.md) from the status's [`mcpServer`](../control/session.md#mcp-server-state), with **Copy**.

- **States.** While the server is off or starting, a sentence says so. A failed server shows its reason, and says to try again from the **Main menu** by choosing MCP. `mcpStateNote` in `src/control/views/mcp-choice.ts` gives the sentences, which the console's [**Connection help**](../console/mcp-screens.md) shows too.
- **File type.** A tab for each file type, in the order the bridge gives them, starting on JSON.
- **Shape.** A list of the file type's shapes, when it has more than one, starting on the first. Each file type keeps its own shape, so a tab that shows again shows the shape chosen there.
- **Clients.** A line names the clients that read the shown shape.
- **Text.** The shape's text, which scrolls sideways where it is wider than the frame.
- **Copy.** **Copy** puts the shown text on the clipboard and says "Copied". A copy that fails says to select the text and copy it.
- **Drawn again.** The frame draws its tabs and list again only when the configurations or a choice change, so a status event doesn't move a tab from under the focus. A choice that new configurations don't hold falls back to the first, with `chosenIn` from the same file.

## Setup frame

`setupFrame` in `ui/src/setup-frame.ts` shows the [status summary](../control/status-summary.md)'s setup part:

- **Model.** The applied model's id, provider, run mode, and effort, each with its label, and **Edit**.
- **No setup.** "Not set up yet", and **Set up**. The frame shows this until the first status.
- **End turn only.** A sentence that says the agents end each turn with no model, because of `--end-turn-only`, and **Edit**.

The button follows the setup action, so it is off with the action's reason, such as "A run plays" or "The MCP client plays the turns". While the action acts, it opens the [setup form](setup-form.md).

## Limits frame

`limitsFrame` in `ui/src/limits-frame.ts` lists each [limit](../control/limits.md) in the order of the [limit rows](../control/limits.md#limit-rows), with the label and the value that the console's **Limits** menu shows. The value sits under the label, since the sidebar is too narrow for both on one line.

The list and the form leave out the [cost limits](../control/limits.md#limit-rows) while the applied model has no price.

- **Values.** A session limit shows its count against the limit, such as `5 of 8`, a turn limit shows its value, and a limit with none shows "no limit".
- **Overrides.** A limit set for this session is marked "set for this session" under its value, as the console marks its row. **Reset to default** under the mark posts [`POST /use-config-value`](../control/control-api/README.md) with the limit's name.
- **Status.** The list is empty until the first status, and each status replaces it.

**Change limits** replaces the list with a field for each limit, labeled with its question from the limit rows, such as "Turns to play from now":

- **Start values.** Each field starts at `fieldValue` from the limit rows: what is left of a session limit, a turn limit's value, or blank for none. A session limit counts from when it is set, so a field sent back unchanged sets the limit that applies now.
- **Changed fields.** **Use for this session** and **Save as default** post the changed fields to [`POST /limits`](../control/control-api/README.md), with `save` false or true. A field left as it started isn't sent, so it gets no override. With no field changed, the form closes with no call.
- **Typed values.** A field reads as the console's question does, so blank is no limit, and commas and a leading `$` are dropped. Text that isn't a number is refused under its field before any call, with the same rule as the bridge's refusal.
- **Refusals.** A 400 puts the rule of each refused limit under its field, such as "Leave it blank for no limit, or write a dollar amount above 0." Any other error shows under the fields. The form stays open, so the user can fix the value.
- **Closing.** A post that acts, **Cancel**, or Esc closes the form and shows the list again, with the focus on **Change limits**.

**Change limits**, **Reset to default**, and the form's two buttons follow the limits action. The form keeps what the user typed across status events, and only its buttons change.

## Decisions

| Decision | Reason |
| --- | --- |
| The sidebar's buttons follow their action through the helper the run buttons use | The [actions](../control/actions.md) already give the reason each call doesn't act, such as a run that plays, an MCP connection, or a sign-in that waits. A reason written in the frame would miss cases, and drift from the bridge's |
| The **Connection** frame switches to the other connection, and has a **Main menu** button too | A switch is one click, and keeps the run's screen. The window opens on the [saved connection](../control/session.md#connection), so the **Main menu** shows only when the user goes back to it |
| The **Main menu** and the **Connection** frame name each connection from one table | Both say what plays the turns, so a connection can't have two names in one window |
| The MCP frame shows the bridge's text, and builds none of its own | The bridge writes each configuration with its server's URL, so the copied text can't name a port it doesn't serve, as [configuration.md](../../mcp-server/configuration.md#decisions) says |
| Copy writes the clipboard with the page's own API, and says when it fails | WebView2 allows a write after a click, and the app needs no Tauri plugin. The text stays on screen, so a refused write still leaves a way to copy it |
| The Limits frame reads the limit rows the console's menu reads | A limit shows with one label and one value in both front ends, and a new limit fails the type check until its row says how both show it |
| A field starts at what is left of a session limit, and only changed fields are sent | The status gives the count a session limit stops at, and the user types how many more. What is left, sent back, sets the same count, so a form saved with one change leaves the other limits as they were |
| The page refuses text that isn't a number before it posts | JSON writes such a value as null, and the bridge's message would name a type, not what to write |
| The window's buttons say "default" where the console says "config value" and "config file" | The window is for players who never open the config file. To them, the config file's value is the limit they get when they set none |
| The form keeps its fields across status events | A status comes with each model call during a run, and a form drawn again would lose what the user was typing |
| The Setup frame reads the status summary's setup part | The summary names the run mode with the label that the bridge's log line uses, so the frame and the log can't name a mode two ways |
