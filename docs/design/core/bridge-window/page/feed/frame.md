# Feed frame

The page's frame that shows the feed's lists in tabs, scrolls back through them, and turns a tab off while the log leaves its records out. Part of the [feed](README.md).

## Feed frame

Under the header, the feed's frame fills the rest of the window beside the [sidebar](../sidebar.md), and opens on the tab chosen last. `showFeed` in `ui/src/feed.ts` draws a tab for each list, in the table's order: **Actions**, **Notes**, and **Logs**.

A tab shows its list, and each list puts the oldest record at the top. Each item draws the record's row from the [feed view](../../control/views.md#feed-view): its local time, then its agent, kind, and text, or its level and message. A long name wraps in its column.

- **Marks.** A failed action, and a note that wasn't saved, are marked, with the failure under the text. A decision's reason sits under it in muted text. A warning or an error is marked in color.
- **Events.** A `feed` event replaces the lists, and each `log` event adds its record to its list.
- **Records.** Each list draws the [feed list view](../../control/views.md#feed-list-view): its records, the **New records** marker, and a failed page's reason at its top. It moves only the items that change: records leave from the top, and arrive at either end.
- **Following.** While a list is scrolled to the bottom, a new record scrolls it to the new bottom. A list scrolled up stays where it is. A list scrolled back to the bottom tells the view, which drops its pages.
- **Scrolling back.** At its top, a list scrolled up asks the view for the page before its oldest record, reads it with `GET /records`, and adds it above, with the records in view where they were.
- **Place.** A hidden list has no height, and the browser drops its scroll position. So each list keeps whether it follows, and its place, from its `scroll` events while it shows. A list that shows again goes back to them, and so does a list whose size changes, which wraps its text onto other lines.
- **Off.** The status names the logger's level, and the [feed view](../../control/views.md#feed-view) says which tabs are off and why. An off tab's tooltip holds its reason. Above the lists, one line holds the view's note. While the chosen tab is off, the frame shows the list the view shows.

## Decisions

| Decision | Reason |
| --- | --- |
| Each list's level is in the list table, and a test checks it against the event table | The page can't bundle the event table's schemas, and the test keeps the two from disagreeing |
| A list scrolled up stays put as actions arrive | The user scrolled up to read an older action, and a jump to the bottom would lose it |
| The lists turn off the browser's scroll anchoring, and keep their own place when a page loads | Off the very top, the browser's anchoring already moves the list down by the page's height, so the list's own move would land it at the bottom and drop the pages |
| A list keeps whether it follows from its scroll events, not from its measured position | A hidden list measures 0, so a measure would stop a list on the other tab from following, and show its oldest record once its tab is chosen. A list keeps its place for when you come back |
