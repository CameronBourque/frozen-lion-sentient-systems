# Feed

The current game's newest log records, which the bridge keeps, and the frame that shows them. Part of the [page](README.md).

## Feed

The feed is the current game's newest [log records](../../bridge/logs.md), in two lists: the `action` records, and every other record. `createFeed` in `src/control/feed.ts` takes each record the logger writes and adds it to its list.

- **Entries.** Each list holds entries: a record, and its [cursor](../../bridge/logs.md#record-cursors) when a log file holds it.
- **Lists.** `src/control/feed-lists.ts` holds `feedListOf`, which puts a record in its list, and `FEED_SIZE`. The bridge and the page both import it, so they split and cut the lists the same way.
- **Size.** Each list keeps the newest 500 records. The page keeps the same 500. The log file keeps them all.
- **The current game.** A `LOAD_READY` line empties both lists, where the log opens the game's file. An exit to the main menu keeps them, so the game's records stay until the next load. Before the first load, the lists hold the records since the launch.
- **Files.** The feed names the log files that hold its records, oldest first. A file joins the list with its first record. A `LOAD_READY` line empties the list with the lists, so an exit keeps the game's file and adds the main menu's file.

  A record with no cursor empties the list too, so the files start after it. The records of a file that couldn't be written are in no file, and a page that read back past them would skip them.
- **Events.** After the first status, `GET /events` sends both lists in one `feed` event, then each record as a `log` event, as the [control API](../control/control-api.md) says. A load sends a `feed` event with empty lists before its own record. A page that opens again, such as from the tray, gets the lists it had.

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
| The feed reads the log records the bridge already writes | The `action` and `model_call` records hold each reason and each call's cost, so the feed needs no second source that could disagree with the log |
| The feed keeps the newest 500 records of each list, in the bridge and in the page | A long run writes thousands of lines, and the page's memory comes from the game's. The log file keeps the full record. One constant keeps the bridge and the page at one size |
| The bridge keeps the feed, and sends it when the page connects | Closing the window gives the game back its memory, as the [bridge window](../README.md#decisions) says. A page that opened again with an empty feed would lose the game's actions until the next one |
| **Agent actions** turns off below the actions' level, with the reason | At `info` or quieter the log holds no actions, so an empty list would look like an agent that does nothing |
| The page reads the actions' level from `src/log-levels.ts`, which the logger and the event table use too | The level of an `action` record and the order of the levels each have one definition, so the window can't disagree with the log |
| The page puts each record in its list with the bridge's `feedListOf` | The lists that a `feed` event sends and the lists that `log` events add to are split by one rule, so a record can't land in one list on connect and the other one live |
| The frame shows **Logs** while **Agent actions** is off, and the chosen tab after | **Logs** is the only list that has records then. Turning **Agent actions** back on returns the user to the tab they picked |
| A list scrolled up stays put as actions arrive | The user scrolled up to read an older action, and a jump to the bottom would lose it |
| A list keeps whether it follows from its scroll events, not from its measured position | A hidden list measures 0, so a measure would stop a list on the other tab from following, and show its oldest record once its tab is chosen. A list keeps its place for when you come back |
| The agent actions have their own list | A turn writes far more other records than actions, so one list of 500 would push out the actions first |
| A load empties the feed, and an exit keeps it | The feed shows one game, as its log file does, so a later step can page back through that game's files. After an exit, the game's records are still what the user wants to read |
| The feed learns its files from its records' cursors | The files that hold a game's records are the files its records name, with no second list that a load or a failed file could leave behind |
| A record with no cursor ends the feed's files | Those records are in no file, so reading back through the older files would show the records on each side as if nothing came between |
| The load handler empties the feed, not the `load_ready` record | The record reaches the feed only at a log level of `info` or noisier, and the load must empty the feed at every level |
