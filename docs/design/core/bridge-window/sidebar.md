# Sidebar

The frame left of the feed that holds the window's other frames, how you hide it, and the choices the page keeps between launches. Part of the [bridge window](README.md).

## Layout

Under the header, `#panes` in `ui/index.html` holds the sidebar and the [feed's frame](status-view.md#feed-frame) in a row. The sidebar is 240 pixels wide, and the feed takes the rest of the row, so the window's smallest width of 640 pixels leaves the feed 400.

`showSidebar` in `ui/src/sidebar.ts` draws the sidebar once, when the page starts:

- **Frame.** `#sidebar-frame` holds the close button at its top right, then the frames, which scroll as one when they pass the window's height.
- **Close.** The close button hides the frame, and the feed takes the row's whole width.
- **Sliver.** While the frame is hidden, a strip 20 pixels wide at the window's left edge sits over the feed's padding, which is 24. Under the pointer, or the keyboard's focus, it widens to show the open button, which shows the frame again. A focus that a click moved there leaves it narrow.
- **Focus.** Each button moves the focus to the one that shows next, so the focus never sits on a hidden button.

The feed's lists keep their place as the frame opens and closes, as [status-view.md](status-view.md#feed-frame) says.

## Frames

Each frame is a `SidebarFrame` from `ui/src/sidebar.ts`: its title, what it shows under the title, and the call that sets it from a status. `main.ts` passes the frames to `showSidebar`, which puts each in a section under its title, in order.

The call that `showSidebar` returns passes each status event to every frame.

A button in a frame follows its [action](control/actions.md) in the status, as the [run buttons](status-view.md#run-buttons) do, through `actionButton` in `ui/src/action-button.ts`. It is on while the action acts, and off with the action's reason as its title the rest of the time.

## Connection frame

`connectionFrame` in `ui/src/connection-frame.ts` is the first frame. It names the [connection](control/session.md#connection) under its line on what plays the turns, which the [**Main menu**](status-view.md#main-menu) shows too, from `CONNECTIONS` in `ui/src/connections.ts`.

- **Switch.** **Switch to MCP** under the built-in agent, and **Switch to the built-in agent** under MCP, posts the other connection to `POST /connection`. The status event that follows names the new connection, and the button switches back.
- **Action.** The button follows the `connect` action, so it is off with "A run plays" during a run, and with the reason of a setup check or a sign-in that waits.
- **Refusals.** A refused switch shows its errors under the button until the next status event.
- **No connection.** The run's screen hides at the **Main menu**, so the frame never shows with no connection. Until a connection is chosen, it says "None chosen", with the button off.

A switch keeps the applied setup, as [session.md](control/session.md#connection) says, so a switch back to the built-in agent plays the same setup.

## Setup frame

`setupFrame` in `ui/src/setup-frame.ts` shows the [status summary](control/status-summary.md)'s setup part:

- **Model.** The applied model's id, provider, run mode, and effort, each with its label, and **Edit**.
- **No setup.** "Not set up yet", and **Set up**. The frame shows this until the first status.
- **End turn only.** A sentence that says the agents end each turn with no model, because of `--end-turn-only`, and **Edit**.

The button follows the setup action, so it is off with the action's reason, such as "A run plays" or "The MCP client plays the turns". While the action acts, the button is still off, and its title says to set the model in the config file, since the window has no setup form yet.

## Limits frame

`limitsFrame` in `ui/src/limits-frame.ts` lists each [limit](control/limits.md) in the order of the [limit rows](control/limits.md#limit-rows), with the label and the value that the console's **Limits** menu shows. The value sits under the label, since the sidebar is too narrow for both on one line.

- **Values.** A session limit shows its count against the limit, such as `5 of 8`, a turn limit shows its value, and a limit with none shows "no limit".
- **Overrides.** A limit set for this session is marked "set for this session" under its value, as the console marks its row. **Reset to default** under the mark posts [`POST /use-config-value`](control/control-api.md) with the limit's name.
- **Status.** The list is empty until the first status, and each status replaces it.

**Change limits** replaces the list with a field for each limit, labeled with its question from the limit rows, such as "Turns to play from now":

- **Start values.** Each field starts at `fieldValue` from the limit rows: what is left of a session limit, a turn limit's value, or blank for none. A session limit counts from when it is set, so a field sent back unchanged sets the limit that applies now.
- **Changed fields.** **Use for this session** and **Save as default** post the changed fields to [`POST /limits`](control/control-api.md), with `save` false or true. A field left as it started isn't sent, so it gets no override. With no field changed, the form closes with no call.
- **Typed values.** A field reads as the console's question does, so blank is no limit, and commas and a leading `$` are dropped. Text that isn't a number is refused under its field before any call, with the same rule as the bridge's refusal.
- **Refusals.** A 400 puts the rule of each refused limit under its field, such as "Leave it blank for no limit, or write a dollar amount above 0." Any other error shows under the fields. The form stays open, so the user can fix the value.
- **Closing.** A post that acts, **Cancel**, or Esc closes the form and shows the list again, with the focus on **Change limits**.

**Change limits**, **Reset to default**, and the form's two buttons follow the limits action. The form keeps what the user typed across status events, and only its buttons change.

## Saved choices

The page keeps whether the sidebar is hidden, and which feed tab is open, in `localStorage`. `savedChoice` in `ui/src/saved.ts` reads each one when the page starts and writes it on each change.

- **Values.** Each choice lists the values it may hold, and the first is its default. A value the list doesn't hold, such as one from an older page, gives the default.
- **Failures.** A storage that can't be read gives the default, and a save that fails keeps the choice until the page closes. Each failure logs a warning to the page's console, and the window goes on.
- **Feed tab.** A saved **Agent actions** tab opens **Logs** while the log level leaves out the actions, and shows again once it doesn't, as the [feed frame](status-view.md#feed-frame) does for a tab you click.

## Decisions

| Decision | Reason |
| --- | --- |
| The sidebar sits under the header, left of the feed | The header holds the run buttons and the session's numbers, which you read whether the sidebar shows or not. The frames set up what the next run plays, so they sit apart from the run that plays |
| The page keeps its choices in `localStorage`, not in the config file | Whether the sidebar shows is about the window, not the agent, and the console has no sidebar. WebView2 keeps the storage between launches and when the window is built again from the tray. The bridge needs no route for it |
| A choice the page can't read or save falls back to its default | The choice is about the look. A window that stopped over it would lose the run's controls |
| The sliver opens under the keyboard's focus too, not under a focus that a click moved there | A sliver that only the pointer opens leaves a keyboard user no way to show the sidebar. One held open after a click on the close button would cover the start of each record until the focus moved on |
| The sliver sits over the feed's padding, and is almost as wide | The feed keeps the row's whole width, and a pointer that stops short of the window's edge still opens the sliver. The narrow strip covers no record, and the open one covers their start only while the pointer or the focus is on it |
| The sidebar's buttons follow their action through the helper the run buttons use | The [actions](control/actions.md) already give the reason each call doesn't act, such as a run that plays, an MCP connection, or a sign-in that waits. A reason written in the frame would miss cases, and drift from the bridge's |
| Each frame is set from each status, and the sidebar passes it on | `main.ts` passes a status to the sidebar once, however many frames it holds, and a frame can follow any part of the status, such as the connection |
| The **Connection** frame switches to the other connection, with no way back to the **Main menu** | The sidebar shows beside the run, where the user wants the other connection, not the question again. Each switch is one click, and the run's screen stays in place |
| The **Main menu** and the **Connection** frame name each connection from one table | Both say what plays the turns, so a connection can't have two names in one window |
| The Limits frame reads the limit rows the console's menu reads | A limit shows with one label and one value in both front ends, and a new limit fails the type check until its row says how both show it |
| A field starts at what is left of a session limit, and only changed fields are sent | The status gives the count a session limit stops at, and the user types how many more. What is left, sent back, sets the same count, so a form saved with one change leaves the other limits as they were |
| The page refuses text that isn't a number before it posts | JSON writes such a value as null, and the bridge's message would name a type, not what to write |
| The window's buttons say "default" where the console says "config value" and "config file" | The window is for players who never open the config file. To them, the config file's value is the limit they get when they set none |
| The form keeps its fields across status events | A status comes with each model call during a run, and a form drawn again would lose what the user was typing |
| The Setup frame reads the status summary's setup part | The summary names the run mode with the label that the bridge's log line uses, so the frame and the log can't name a mode two ways |
| A hidden view sets `display: none` over its own `display` | `common.css` gives `[hidden]` that rule, so a view that sets `display`, such as the sidebar's frame, still hides |
