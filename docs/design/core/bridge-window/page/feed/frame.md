# Feed frame

The page's frame that shows the feed's lists in tabs, scrolls back through them, and turns a tab off while the log leaves its records out. Part of the [feed](README.md).

## Feed frame

Under the header, the feed's frame fills the rest of the window beside the [sidebar](../sidebar.md), and opens on the tab chosen last. `showFeed` in `ui/src/feed.ts` draws a tab for each list, in the table's order: **Actions**, **Notes**, and **Logs**.

A tab shows its list, and each list puts the oldest record at the top.

- **Actions.** Each `action` record's local time, kind, and reason. The kind is its `order`, or else its tool, in words: **Found city** for `unit_action`'s `found_city`, **End turn** for `end_turn`. A failed action is marked, with its failure under the reason.
- **Notes.** Each note's local time, its kind, and its text: **Plan** and the plan, **Journal** and the entry, **Decision** with its id, the decision, and its reason under it in muted text, and **Result of** the decision's id, and the result.

  A note that wasn't saved is marked, with its failure under the text.
- **Logs.** Each other record's local time and message. A warning or an error is marked in color, after the same word the console prints, `warning` or `error`.
- **Events.** A `feed` event replaces the lists, and each `log` event adds its record to its list.
- **Following.** While a list is scrolled to the bottom, a new record scrolls it to the new bottom, and the list holds the newest 500 records. A list scrolled up stays where it is.
- **Scrolling back.** At its top, a list scrolled up asks `GET /records` for the [page](pages.md#pages) before its oldest record, and adds it above, with the records in view where they were. It asks one page at a time.

  A list with fewer than 500 records asks for none, because the bridge's list then holds every record of the game. Neither does a list whose oldest record has no cursor, or whose last page said no older records are left.
- **Marker.** While a list is scrolled up, it keeps every record it has, and the records that arrive go under a **New records** marker.
- **Back at the bottom.** A list scrolled back to the bottom drops the loaded pages and the marker, and keeps the newest 500 records. A `feed` event drops them too, with the lists it replaces. A page that answers after a drop is dropped.
- **Failed pages.** A page that doesn't load says why at the top of the list. The list asks for no more pages until it drops its pages.
- **Place.** A hidden list has no height, and the browser drops its scroll position. So each list keeps whether it follows, and its place, from its `scroll` events while it shows. A list that shows again goes back to them, and so does a list whose size changes, which wraps its text onto other lines.
- **Off.** The status names the logger's level. A tab is off while the level is quieter than its list's level in the table, as the log then holds none of its records. Both **Actions** and **Notes** are at `ACTION_LEVEL` in `src/log-levels.ts`, which is `decisions`, so they turn off together.

  An off tab's tooltip says why and which `logLevel` shows its records. Above the lists, one line names every list that is off. While the chosen tab is off, the frame shows **Logs**, which is never off, and the chosen tab shows again once it is back on.

## Decisions

| Decision | Reason |
| --- | --- |
| Kinds in words, and a tool that takes many actions shows the one it took | A player reads **Found city** faster than `unit_action`, and every `unit_action` would look alike |
| A tab turns off below its list's level, with the reason | At `info` or quieter the log holds no actions or notes, so an empty list would look like an agent that does nothing |
| Each list's level is in the list table, and a test checks it against the event table | The page can't bundle the event table's schemas, and the test keeps the two from disagreeing |
| The frame shows **Logs** while the chosen tab is off, and the chosen tab after | **Logs** holds records at every level. Turning the chosen tab back on returns the user to the tab they picked |
| A list scrolled up stays put as actions arrive | The user scrolled up to read an older action, and a jump to the bottom would lose it |
| A list scrolled up keeps every record, and drops the loaded pages at the bottom | Cutting the oldest records would take away the ones the user scrolled up to read. At the bottom the user reads the newest records, and the page's memory comes from the game's |
| The records that arrive while scrolled up show under a marker | The user sees where the new records start, without a jump from the record they read |
| A list asks for older pages only while it holds 500 records | A list with fewer holds the whole game, and a request would read back through the game's files to find nothing |
| The lists turn off the browser's scroll anchoring, and keep their own place when a page loads | Off the very top, the browser's anchoring already moves the list down by the page's height, so the list's own move would land it at the bottom and drop the pages |
| A page that answers after a drop is dropped | After a load it holds another game's records, and after a return to the bottom it would add records above the newest 500 |
| A failed page stops the list asking until it drops its pages | A list at its top would ask again on each scroll event |
| A list keeps whether it follows from its scroll events, not from its measured position | A hidden list measures 0, so a measure would stop a list on the other tab from following, and show its oldest record once its tab is chosen. A list keeps its place for when you come back |
