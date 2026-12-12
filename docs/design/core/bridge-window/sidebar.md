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

## Setup frame

`setupFrame` in `ui/src/setup-frame.ts` shows the [status summary](control/status-summary.md)'s setup part:

- **Model.** The applied model's id, provider, run mode, and effort, each with its label, and **Edit**.
- **No setup.** "Not set up yet", and **Set up**. The frame shows this until the first status.
- **End turn only.** A sentence that says the agents end each turn with no model, because of `--end-turn-only`, and **Edit**.

The button follows the setup action, so it is off with the action's reason, such as "A run plays" or "The MCP client plays the turns". While the action acts, the button is still off, and its title says to set the model in the config file, since the window has no setup form yet.

## Limits frame

`limitsFrame` in `ui/src/limits-frame.ts` lists each [limit](control/limits.md) in the order of the [limit rows](control/limits.md#limit-rows), with the label and the value that the console's **Limits** menu shows. The value sits under the label, since the sidebar is too narrow for both on one line.

- **Values.** A session limit shows its count against the limit, such as `5 of 8`, a turn limit shows its value, and a limit with none shows "no limit".
- **Overrides.** A limit set for this session is marked "set for this session" under its value, as the console marks its row.
- **Status.** The list is empty until the first status, and each status replaces it.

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
| The Limits frame reads the limit rows the console's menu reads | A limit shows with one label and one value in both front ends, and a new limit fails the type check until its row says how both show it |
| The Setup frame reads the status summary's setup part | The summary names the run mode with the label that the bridge's log line uses, so the frame and the log can't name a mode two ways |
| A hidden view sets `display: none` over its own `display` | `common.css` gives `[hidden]` that rule, so a view that sets `display`, such as the sidebar's frame, still hides |
