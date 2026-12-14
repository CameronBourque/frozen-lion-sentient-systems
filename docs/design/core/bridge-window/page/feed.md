# Feed

The current game's newest log records, which the bridge keeps, and the frame that shows them. Part of the [page](README.md).

## Feed

The feed is the current game's newest [log records](../../bridge/logs.md), in three lists: `actions`, the `action` records; `notes`, the agent's [notes](../../bridge/logs.md#notes); and `logs`, every other record. `createFeed` in `src/control/feed.ts` takes each record the logger writes and adds it to its list.

- **Entries.** Each list holds entries: a record, and its [cursor](#cursors) when a log file holds it.
- **Lists.** `FEED_LISTS` in `src/control/feed-lists.ts` holds the lists in one table, with the events each list takes and the level that writes them. `logs` takes the records of every other event, at any level, so a new event shows somewhere. `feedListOf` looks a record's event up in the table.

  The file holds `FEED_SIZE` too. The bridge and the page both import it, so they split and cut the lists the same way, and the feed builds its lists from the table's names.
- **Size.** Each list keeps the newest 500 records. The page keeps the same 500 while a list follows, and more while you [scroll back](#feed-frame). The log file keeps them all.
- **The current game.** A `LOAD_READY` line empties the lists, where the log opens the game's file. An exit to the main menu keeps them, so the game's records stay until the next load. Before the first load, the lists hold the records since the launch.
- **Files.** The feed keeps the paths of the log files that hold its records, oldest first, by name. A file joins the list with its first record. A `LOAD_READY` line empties the list with the lists, so an exit keeps the game's file and adds the main menu's file.

  A record with no cursor empties the list too, so the files start after it. The records of a file that couldn't be written are in no file, and a page that read back past them would skip them.
- **Events.** After the first status, `GET /events` sends the lists in one `feed` event, then each record as a `log` event, as the [control API](../control/control-api.md) says. A load sends a `feed` event with empty lists before its own record. A page that opens again, such as from the tray, gets the lists it had.

`main.ts` creates the feed right after the logger, so its lists hold the launch's first records. It holds them in the console too, which doesn't read them.

## Cursors

A record's cursor names where its line starts: `{ "file": "2026-10-23-181911.log", "offset": 4096 }`, the log file's name and the byte offset of the line in it. The feed makes it from the record's [place](../../bridge/logs.md#record-places), which has the file's path.

The cursor names a record, not its count from the newest record, so the records that arrive later don't move it.

## Pages

`page({ list, cursor, count })` on the feed reads the records of a list before a cursor, from the files that hold the current game's records. The [control API](../control/control-api.md) serves it as `GET /records`.

- **Files.** The page reads the cursor's file back from the cursor's offset, then each older file of the feed's files whole, back to the first. A cursor whose file isn't one of the feed's files is refused, so a page never reads another game or a file the feed didn't list.
- **Reading back.** `readBefore` in `src/control/feed-pages.ts` reads each file from its end in 64 KiB chunks, and splits the lines on their newline bytes. A page reads only as far back as its records go.
- **Records.** Each record comes with its cursor, oldest first, and the page has at most `count`, which is 500 at most. `more` says whether the files hold an older record of the list. The reader finds it by reading one record past the page.
- **Lines that aren't records.** A line that isn't JSON, or lacks a record's fields, is skipped. The logger writes each line whole, so only a write cut short leaves one.

## Feed frame

Under the header, the feed's frame fills the rest of the window beside the [sidebar](sidebar.md), and opens on the tab chosen last. `showFeed` in `ui/src/feed.ts` draws a tab for each list, in the table's order: **Agent actions**, **Notes**, and **Logs**.

A tab shows its list, and each list puts the oldest record at the top.

- **Agent actions.** Each `action` record's local time, tool, and reason. A failed action is marked, with its failure under the reason.
- **Notes.** Each note's local time, its kind, and its text: **Plan** and the plan, **Journal** and the entry, **Decision** with its id, the decision, and its reason under it, and **Result of** the decision's id, and the result. A note that wasn't saved is marked, with its failure under the text.
- **Logs.** Each other record's local time and message. A warning or an error is marked in color, after the same word the console prints, `warning` or `error`.
- **Events.** A `feed` event replaces the lists, and each `log` event adds its record to its list.
- **Following.** While a list is scrolled to the bottom, a new record scrolls it to the new bottom, and the list holds the newest 500 records. A list scrolled up stays where it is.
- **Scrolling back.** At its top, a list scrolled up asks `GET /records` for the [page](#pages) before its oldest record, and adds it above, with the records in view where they were. It asks one page at a time.

  A list with fewer than 500 records asks for none, because the bridge's list then holds every record of the game. Neither does a list whose oldest record has no cursor, or whose last page said no older records are left.
- **Marker.** While a list is scrolled up, it keeps every record it has, and the records that arrive go under a **New records** marker.
- **Back at the bottom.** A list scrolled back to the bottom drops the loaded pages and the marker, and keeps the newest 500 records. A `feed` event drops them too, with the lists it replaces. A page that answers after a drop is dropped.
- **Failed pages.** A page that doesn't load says why at the top of the list. The list asks for no more pages until it drops its pages.
- **Place.** A hidden list has no height, and the browser drops its scroll position. So each list keeps whether it follows, and its place, from its `scroll` events while it shows. A list that shows again goes back to them, and so does a list whose size changes, which wraps its text onto other lines.
- **Off.** The status names the logger's level. A tab is off while the level is quieter than its list's level in the table, as the log then holds none of its records. Both **Agent actions** and **Notes** are at `ACTION_LEVEL` in `src/log-levels.ts`, which is `decisions`, so they turn off together.

  An off tab's tooltip says why and which `logLevel` shows its records. Above the lists, one line names every list that is off. While the chosen tab is off, the frame shows **Logs**, which is never off, and the chosen tab shows again once it is back on.

## Decisions

| Decision | Reason |
| --- | --- |
| The feed reads the log records the bridge already writes | The `action` and `model_call` records hold each reason and each call's cost, so the feed needs no second source that could disagree with the log |
| The feed keeps the newest 500 records of each list, in the bridge and in the page | A long run writes thousands of lines, and the page's memory comes from the game's. The log file keeps the full record. One constant keeps the bridge and the page at one size |
| The bridge keeps the feed, and sends it when the page connects | Closing the window gives the game back its memory, as the [bridge window](../README.md#decisions) says. A page that opened again with an empty feed would lose the game's actions until the next one |
| A tab turns off below its list's level, with the reason | At `info` or quieter the log holds no actions or notes, so an empty list would look like an agent that does nothing |
| Each list's level is in the list table, and a test checks it against the event table | The page can't bundle the event table's schemas, and the test keeps the two from disagreeing |
| The page puts each record in its list with the bridge's `feedListOf` | The lists that a `feed` event sends and the lists that `log` events add to are split by one rule, so a record can't land in one list on connect and the other one live |
| The frame shows **Logs** while the chosen tab is off, and the chosen tab after | **Logs** holds records at every level. Turning the chosen tab back on returns the user to the tab they picked |
| A list scrolled up stays put as actions arrive | The user scrolled up to read an older action, and a jump to the bottom would lose it |
| A list scrolled up keeps every record, and drops the loaded pages at the bottom | Cutting the oldest records would take away the ones the user scrolled up to read. At the bottom the user reads the newest records, and the page's memory comes from the game's |
| The records that arrive while scrolled up show under a marker | The user sees where the new records start, without a jump from the record they read |
| A list asks for older pages only while it holds 500 records | A list with fewer holds the whole game, and a request would read back through the game's files to find nothing |
| The lists turn off the browser's scroll anchoring, and keep their own place when a page loads | Off the very top, the browser's anchoring already moves the list down by the page's height, so the list's own move would land it at the bottom and drop the pages |
| A page that answers after a drop is dropped | After a load it holds another game's records, and after a return to the bottom it would add records above the newest 500 |
| A failed page stops the list asking until it drops its pages | A list at its top would ask again on each scroll event |
| A list keeps whether it follows from its scroll events, not from its measured position | A hidden list measures 0, so a measure would stop a list on the other tab from following, and show its oldest record once its tab is chosen. A list keeps its place for when you come back |
| The agent actions have their own list | A turn writes far more other records than actions, so one list of 500 would push out the actions first |
| The agent's notes have their own list | A turn writes a few notes among many other records, so they would scroll out of **Logs** and its 500 as the actions would |
| The lists are one table of events, and `logs` takes the rest | A new list is a row, not another branch in the bridge and the page. A record of an event that no row names still shows in **Logs** |
| A load empties the feed, and an exit keeps it | The feed shows one game, as its log file does, so a later step can page back through that game's files. After an exit, the game's records are still what the user wants to read |
| A cursor names the file, not its path | The page can only name a file that the feed lists, so `GET /records` can't read any other file. The cursor doesn't show the user's folders |
| The feed reads pages back from the cursor's offset, a chunk at a time | A game's file at `debug` grows by many megabytes, and a page of the newest records needs only its end |
| `more` comes from reading one record past the page | A page needs no count of the list, which would read the whole game's files |
| The feed learns its files from its records' places | The files that hold a game's records are the files its records name, with no second list that a load or a failed file could leave behind |
| A record with no cursor ends the feed's files | Those records are in no file, so reading back through the older files would show the records on each side as if nothing came between |
| The load handler empties the feed, not the `load_ready` record | The record reaches the feed only at a log level of `info` or noisier, and the load must empty the feed at every level |
