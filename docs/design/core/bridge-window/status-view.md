# Status view

What the window shows, from the **Main menu** to the run, and where each part comes from. Part of the [bridge window](README.md).

## Screens

The page shows one screen at a time, chosen by the [connection](control/session.md#connection) in each status. `showScreens` in `ui/src/screens.ts` shows the **Main menu** while the connection is `none`, and the run's screen, which the rest of this file describes, while it is `agent` or `mcp`.

- **At launch.** Every screen stays hidden until the first status. The bridge launches with no connection, so the first status shows the **Main menu**. A page that opens again from the tray during a run shows the run's screen first.
- **Switches.** Each switch of the connection comes as a status event, so the page keeps no screen of its own. A front end that returns to the **Main menu**, such as the console, moves the window there too.
- **Focus.** When the screen that held the focus hides, the focus moves to the screen that shows, so it never sits on a hidden button.

## Main menu

`showMainMenu` in `ui/src/main-menu.ts` draws the title, the question "Who plays the turns?", and a button for each connection in `CONNECTIONS` from `ui/src/connections.ts`, each over a line that says what plays the turns:

- **Built-in agent** posts `{ kind: "agent" }` to `POST /connection`. A model plays each turn, with the setup and limits that the sidebar sets.
- **MCP** posts `{ kind: "mcp" }`. An MCP client that the user prompts plays the turns with the bridge's tools.

Both buttons follow the `connect` [action](control/actions.md), as the [run buttons](#run-buttons) do, so a setup check or a sign-in that waits turns them off with its reason. A refused choice shows its errors under the buttons until the next status event.

## Contents

While a run plays, the window shows:

- the header, with the [status summary](control/status-summary.md)'s parts,
- each agent action and its reason, from the `action` records in the [log](../bridge/logs.md),
- the newest log lines, with warnings and errors marked.

The page gets each one from the [control layer](control/README.md)'s events. The actions and the log lines come from the [feed](#feed).

## Header

The header shows the title, then one field for each part of the status summary, each with its label: **Model**, **Phase**, **Turn**, and a field for each session limit that shows. A limit's field shows the count over the limit, such as `41,200 / 2,000,000`, or the count alone when no limit is set.

- **Each status event.** `showHeader` in `ui/src/header.ts` replaces every field, so a part that the status drops, such as a cost limit removed, leaves the header.
- **Reached limit.** A reached limit's field has the `reached` class, which colors its value.
- **Turn.** Before a turn signal names a turn, **Turn** shows "none yet", so the fields after it don't move when one does.
- **Amounts.** Each limit's count and limit come from `SESSION_AMOUNTS` in `src/control/amounts.ts`, which the console's spend line uses too.
- **Text only.** The fields go into the page with `textContent`, so a model's id with markup in it stays text.

The fields wrap onto a second row in a window too narrow for one.

## Run buttons

Under the fields, **Start**, **Pause**, **Resume**, and **Stop** each post their call to the [control API](control/control-api.md). Each one is on while its [action](control/actions.md) acts, and off with the action's reason as its title the rest of the time.

`actionButton` in `ui/src/action-button.ts` makes each one, and the [sidebar](sidebar.md#frames)'s buttons too.

- **Drawn once.** `showRunButtons` in `ui/src/run-buttons.ts` draws the buttons when the page starts, off until the first status. Each status event then turns them on or off.
- **Refusals.** A call that didn't act shows its errors beside the buttons, from `post()` in `ui/src/bridge.ts`. The next status event clears them.

## Feed

The feed is the current game's newest [log records](../bridge/logs.md), in two lists: the `action` records, and every other record. `createFeed` in `src/control/feed.ts` takes each record the logger writes and adds it to its list.

- **Lists.** `src/control/feed-lists.ts` holds `feedListOf`, which puts a record in its list, and `FEED_SIZE`. The bridge and the page both import it, so they split and cut the lists the same way.
- **Size.** Each list keeps the newest 500 records. The page keeps the same 500. The log file keeps them all.
- **The current game.** A `LOAD_READY` line empties both lists, where the log opens the game's file. An exit to the main menu keeps them, so the game's records stay until the next load. Before the first load, the lists hold the records since the launch.
- **Events.** After the first status, `GET /events` sends both lists in one `feed` event, then each record as a `log` event, as the [control API](control/control-api.md) says. A load sends a `feed` event with empty lists before its own record. A page that opens again, such as from the tray, gets the lists it had.

`main.ts` creates the feed right after the logger, so its lists hold the launch's first records. It holds them in the console too, which doesn't read them.

## Feed frame

Under the header, the feed's frame fills the rest of the window beside the [sidebar](sidebar.md), and opens on the tab chosen last. `showFeed` in `ui/src/feed.ts` draws a tab for each list, **Agent actions** first and **Logs** second, and a tab shows its list. Both lists put the oldest record at the top.

- **Agent actions.** Each `action` record's local time, tool, and reason. A failed action is marked, with its failure under the reason.
- **Logs.** Each other record's local time and message. A warning or an error is marked in color, after the same word the console prints, `warning` or `error`.
- **Events.** A `feed` event replaces both lists, and each `log` event adds its record to its list.
- **Following.** While a list is scrolled to the bottom, a new record scrolls it to the new bottom. A list scrolled up stays where it is.
- **Place.** A hidden list has no height, and the browser drops its scroll position. So each list keeps whether it follows, and its place, from its `scroll` events while it shows. A list that shows again goes back to them, and so does a list whose size changes, which wraps its text onto other lines.
- **Off.** The status names the logger's level. While the level is quieter than `ACTION_LEVEL` in `src/log-levels.ts`, which is `decisions`, the log holds no actions. **Agent actions** is then off, the frame shows **Logs**, and it says why and which `logLevel` shows the actions.

  Once **Agent actions** is back on, the tab chosen last shows again.

## Decisions

| Decision | Reason |
| --- | --- |
| The status view reads the log records the bridge already writes | The `action` and `model_call` records hold each reason and each call's cost, so the view needs no second source that could disagree with the log |
| The feed keeps the newest 500 records of each list, in the bridge and in the page | A long run writes thousands of lines, and the page's memory comes from the game's. The log file keeps the full record. One constant keeps the bridge and the page at one size |
| The bridge keeps the feed, and sends it when the page connects | Closing the window gives the game back its memory, as the [bridge window](README.md#decisions) says. A page that opened again with an empty feed would lose the game's actions until the next one |
| **Agent actions** turns off below the actions' level, with the reason | At `info` or quieter the log holds no actions, so an empty list would look like an agent that does nothing |
| The page reads the actions' level from `src/log-levels.ts`, which the logger and the event table use too | The level of an `action` record and the order of the levels each have one definition, so the window can't disagree with the log |
| The page puts each record in its list with the bridge's `feedListOf` | The lists that a `feed` event sends and the lists that `log` events add to are split by one rule, so a record can't land in one list on connect and the other one live |
| The frame shows **Logs** while **Agent actions** is off, and the chosen tab after | **Logs** is the only list that has records then. Turning **Agent actions** back on returns the user to the tab they picked |
| A list scrolled up stays put as actions arrive | The user scrolled up to read an older action, and a jump to the bottom would lose it |
| A list keeps whether it follows from its scroll events, not from its measured position | A hidden list measures 0, so a measure would stop a list on the other tab from following, and show its oldest record once its tab is chosen. A list keeps its place for when you come back |
| The agent actions have their own list | A turn writes far more other records than actions, so one list of 500 would push out the actions first |
| A load empties the feed, and an exit keeps it | The feed shows one game, as its log file does, so a later step can page back through that game's files. After an exit, the game's records are still what the user wants to read |
| The load handler empties the feed, not the `load_ready` record | The record reaches the feed only at a log level of `info` or noisier, and the load must empty the feed at every level |
| The header shows the parts of the status summary, not the player whose turn it is | The status names the turn but no player. The window plays one agent in phase 3, so the turn is the agent's |
| Each status event replaces every header field | A status is a whole snapshot. Replacing the fields leaves no field from an older status, and the header has fewer than ten |
| The turn keeps its field before the first turn signal | A field that showed up later would move the limits to its right while the user reads them |
| The page writes text with `textContent`, never markup | A model's id and, later, a log line come from outside the page. The CSP refuses inline scripts, and text keeps them from adding elements at all |
| The four run buttons always show, and the ones that don't act are off | A button that came and went with the phase would move the others under the pointer. A window has room for every button, unlike the console's key line, and the title on an off button says why it is off |
| The buttons are drawn once, and a status only turns them on or off | A button replaced on each status would lose the focus and a press in progress |
| A refusal shows until the next status event | A call is refused when the status changed before it arrived, so the reason holds only until the status changes again. The next status shows which buttons act now |
| The connection in the status picks the screen, and the page keeps none of its own | The bridge holds the connection, and the console can change it. A screen that the page chose would show the **Main menu** after the console left it, or keep it after a reopen during a run |
| Every screen stays hidden until the first status | A page that opens again during a run would otherwise show the **Main menu** for a moment, with buttons that a click could reach |
| The **Main menu** shows at every launch, even with a saved setup | The connection decides whether a model spends, so the user chooses it each time. A switch keeps the setup, so choosing the built-in agent costs one click |
| The header's layout is private to `header.ts`, and its tests read the DOM | Only `showHeader` has an importer, and lint refuses an export that only tests import. happy-dom gives the tests the DOM that the webview has |
