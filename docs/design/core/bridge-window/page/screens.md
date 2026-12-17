# Screens

Which screen the window shows, and the **Main menu**. Part of the [page](README.md).

## Screens

The page shows one screen at a time, chosen by the [connection](../control/session.md#connection) in each status. `showScreens` in `ui/src/screens.ts` shows the **Main menu** while the connection is `none`, and the [run's screen](README.md#run-screen) while it is `agent` or `mcp`.

MCP shares the run's screen, so the feed is drawn once, and its [header](header.md) and [sidebar](sidebar.md#frames) follow the connection.

- **At launch.** Every screen stays hidden until the first status. The bridge launches on the [saved connection](../control/session.md#connection), so the first status shows its run's screen, or the **Main menu** with none saved. A page that opens again from the tray during a run shows the run's screen first.
- **Switches.** Each switch of the connection comes as a status event, so the page keeps no screen of its own. A return to the **Main menu**, from the [**Connection** frame](frames.md#connection-frame) or the console, moves the window there.
- **Focus.** When the screen that held the focus hides, the focus moves to the screen that shows, so it never sits on a hidden button.

## Main menu

`showMainMenu` in `ui/src/main-menu.ts` draws the title, the question "Who plays the turns?", and a button for each connection, each over a line that says what plays the turns. The names and lines come from `CONNECTIONS` in `src/control/connections.ts`, which the console's [**Main menu**](../console/README.md#main-menu) reads too:

- **Built-in agent** posts `{ kind: "agent" }` to `POST /connect`. A model plays each turn, with the setup and limits that the sidebar sets.
- **MCP** posts `{ kind: "mcp" }`. An MCP client that the user prompts plays the turns with the bridge's tools.

Both buttons follow the `connect` [action](../control/actions.md), as the [run buttons](header.md#run-buttons) do, so a setup check or a sign-in that waits turns them off with its reason. A refused choice shows its errors under the buttons until the next status event.

**Quit** sits under the choices, as the **Quit** row of the console's **Main menu** does. It follows the `quit` action, and asks the app to quit through `quitApp` in `ui/src/bridge.ts`, which invokes the app's `quit_app` command.

The command quits as **Quit** in the tray does. An ask the app didn't take shows its error under the buttons.

## Decisions

| Decision | Reason |
| --- | --- |
| The connection in the status picks the screen, and the page keeps none of its own | The bridge holds the connection, and the console can change it. A screen that the page chose would show the **Main menu** after the console left it, or keep it after a reopen during a run |
| Every screen stays hidden until the first status | A page that opens again during a run would otherwise show the **Main menu** for a moment, with buttons that a click could reach |
| The **Main menu** has **Quit**, which quits through the app, as the control API serves no quit | Without it, the window's user could quit only from the tray. Through the app, it shares the tray's path, which kills a bridge that hangs, and the bridge's exit ends the app and removes its tray icon |
| The **Main menu** shows at launch only with no connection saved | The user left off on the saved connection, so it opens there. The connection doesn't spend by itself: the built-in agent waits for **Start**, so asking at each launch costs a click and guards nothing |
