# Feed lists

The current game's newest log records, which the bridge keeps in its lists and sends to the page. Part of the [feed](README.md).

## Feed

The feed is the current game's newest [log records](../../../bridge/logs.md), in three lists: `actions`, the `action` records; `notes`, the agent's [notes](../../../bridge/logs.md#notes); and `logs`, every other record. `createFeed` in `src/control/feed.ts` takes each record the logger writes and adds it to its list.

- **Entries.** Each list holds entries: a record, and its [cursor](pages.md#cursors) when a log file holds it.
- **Lists.** `FEED_LISTS` in `src/control/views/feed-lists.ts` holds the lists in a table, with the events each list takes and the level that writes them. `logs` takes the records of every other event, at any level, so a new event shows somewhere. `feedListOf` looks a record's event up in the table.

  The file holds `FEED_SIZE` too. The bridge and the page both import it, so they split and cut the lists the same way, and the feed builds its lists from the table's names.
- **Size.** Each list keeps the newest 500 records. The page keeps the same 500 while a list follows, and more while you [scroll back](frame.md#feed-frame). The log file keeps them all.
- **The current game.** A `LOAD_READY` line empties the lists, where the log opens the game's file. An exit to the main menu keeps them, so the game's records stay until the next load. Before the first load, the lists hold the records since the launch.
- **Files.** The feed keeps the paths of the log files that hold its records, oldest first, by name. A file joins the list with its first record. A `LOAD_READY` line empties the list with the lists, so an exit keeps the game's file and adds the main menu's file.

  A record with no cursor empties the list too, so the files start after it. The records of a file that couldn't be written are in no file, and a page that read back past them would skip them.
- **Events.** After the first status, `GET /events` sends the lists in one `feed` event, then each record as a `log` event, as the [control API](../../control/control-api/events.md) says. A load sends a `feed` event with empty lists before its own record. A page that opens again, such as from the tray, gets the lists it had.

`main.ts` creates the feed right after the logger, so its lists hold the launch's first records. The full-screen console's [feed pane](../../console/full-screen/feed-pane.md) shows them too, from the bridge's start.

## Decisions

| Decision | Reason |
| --- | --- |
| The feed reads the log records the bridge already writes | The `action` and `model_call` records hold each reason and each call's cost, so the feed needs no second source that could disagree with the log |
| The feed keeps the newest 500 records of each list, in the bridge and in the page | A long run writes thousands of lines, and the page's memory comes from the game's. The log file keeps the full record. One constant keeps the bridge and the page at one size |
| The bridge keeps the feed, and sends it when the page connects | Closing the window gives the game back its memory, as the [bridge window](../../README.md#decisions) says. A page that opened again with an empty feed would lose the game's actions until the next one |
| The page puts each record in its list with the bridge's `feedListOf` | The lists that a `feed` event sends and the lists that `log` events add to are split by one rule, so a record can't land in one list on connect and the other one live |
| The agent actions have their own list | A turn writes far more other records than actions, so one list of 500 would push out the actions first |
| The agent's notes have their own list | A turn writes a few notes among many other records, so they would scroll out of **Logs** and its 500 as the actions would |
| The lists are one table of events, and `logs` takes the rest | A new list is a row, not another branch in the bridge and the page. A record of an event that no row names still shows in **Logs** |
| A load empties the feed, and an exit keeps it | The feed shows one game, as its log file does, so a later step can page back through that game's files. After an exit, the game's records are still what the user wants to read |
| The load handler empties the feed, not the `load_ready` record | The record reaches the feed only at a log level of `info` or noisier, and the load must empty the feed at every level |
