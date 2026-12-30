# Full-screen feed pane

How the full-screen console's pane shows the [feed's lists](../../page/feed/lists.md), switches between them, scrolls and pages back through them, and counts the lines out of sight. Part of the [full-screen console](README.md).

## Lists

`createFeedPane` in `src/control/console/feed-pane.ts` takes the lists the [feed](../../page/feed/lists.md#feed) holds as the full screen opens, then each record the feed adds. So the pane shows the records from the bridge's start, as the window does, and the line console prints them until then.

- **Lines.** Each record is one line of the row that the [feed view](../../control/views.md#feed-view) gives it: the local time, then the agent, the kind, and the text, or a warning's or an error's word and the message, as the line console prints it. A detail and a failure go under the text on lines of their own, indented.
- **Colour.** A warning shows in the warning colour, and an error, a failed action, and a note that wasn't saved in the error colour.
- **Records.** Each list keeps its records in the [feed list view](../../control/views.md#feed-list-view), as the window's lists do. A list that follows keeps the newest 500, and one scrolled up keeps every record, with the **New records** marker line before the first that came after.
- **Numbers.** Each line's number is greater than the line's above it. New records count up, older pages count down from the oldest line, and the marker and a failed page's line take a number between, so a number names the same line as others come and go.
- **Loads.** A load's `feed` event replaces the lists, and each list's view follows again.

## Tabs

The pane's top row names the lists in the feed's order, with the shown one in brackets, such as `[Actions]  Notes  Logs`. It opens on **Actions**, as the window does.

- **Tab.** Tab shows the next list that is on, and comes back to the first after the last. The footer labels it `[tab] Lists` while more than one list is on.
- **Off.** The feed view says which lists are off and why. An off list reads `(off)` after its name, and the view's note shows under the row, while it shows **Logs**. Tab passes an off list, and the chosen list shows again once it is back on.
- **Views.** Each list keeps its own view, as each of the window's tabs keeps its place, so Tab back to a list scrolled up finds it where it was.

## View

The full screen keeps a view of each list, since the line console leaves the scrolling to the terminal. `layoutScreen` lays out the shown list under the tab row from its view, which either follows or is scrolled up:

- **Following.** The pane shows the newest rows, and each new line moves them up.
- **Scrolled up.** The view holds the number of the line at the pane's bottom, and how many of that line's rows lie below the pane. New lines don't move it, and a resize wraps the lines again around the same line.

The key reader passes PgUp, PgDn, Home, and End to the pane, as [keys.md](../keys.md#keys-and-focus) says, and they move the view:

- PgUp puts the row above the pane's top row of lines at its bottom row of lines, so a page skips no row.
- PgDn puts the row below the bottom row of lines at the top. A pane too short for count rows pages by its height.
- Home puts the oldest line the list holds at the pane's top.
- End follows the newest line.

A view that reaches the newest row follows again, so a scrolled-up view always has rows below it. When the lines fit in the pane, the keys leave it following.

When the list drops the line a view holds, the view holds the line after it.

## Older pages

After each key, the full screen tells the pane whether the shown list follows, is scrolled up, or shows its oldest line's first row. The feed list view does the rest, as in the window:

- **At the top.** At its oldest line, the list asks the feed's [`page`](../../page/feed/pages.md#pages) for the page before it, in the bridge with no HTTP, one page at a time. The page goes above, and the view stays on its line. PgUp or Home at the top again asks for the next page.
- **Following again.** A list that follows again drops its pages and the marker, and keeps the newest 500.
- **Failed pages.** A page that doesn't load puts `Can't load older records:` and the reason at the list's top, in the error colour, and the list asks for no more until it follows again.

A row at the pane's top counts the lines above it, such as `↑ 340 lines above`, and a row at its bottom counts the lines below, such as `↓ 12 lines below`. Each count stops at 999, and reads `999+` past it. A menu's more markers share the text.

A count row covers the pane's top or bottom row, and shows only when there are lines to count and a row of lines stays between the count rows. A line cut at the pane's edge counts as shown.

The footer adds a label for each of the pane's keys after the status's keys, only while the keys act, as the key table's labels do:

- `[tab] Lists` first, while more than one list is on,
- `[pgup/pgdn] Scroll` while the lines take more rows than the pane has without the labels, since lines that fit there need no scrolling,
- `[home] Oldest` while rows are above the pane,
- `[end] Newest` while rows are below it.

A label that wraps onto a footer row of its own takes that row from the pane. A shorter pane can only hide more rows, such as the oldest one, so the layout reads the labels again at the pane they leave, where each key that acted still acts. Labels that would leave the pane no rows show none.

A menu's footer shows no keys, so the size check leaves the labels out. While the line that asks for a larger terminal shows, the scroll keys move nothing.

## Decisions

| Decision | Reason |
| --- | --- |
| The pane shows the feed's lists, not a store of its own | The console and the window then show the same records, split and worded alike, and the console gets the window's lists with no second store of lines |
| Only the full-screen console shows the lists | The line console has no pane and leaves the scrolling to the terminal, so it prints each record once, as the logger writes it |
| The pane opens on **Actions** | The window opens there too, and the actions are what a player watches the agent for |
| Tab switches the list, and each list keeps its own view | Tab is free in the key table, and one key that cycles fits three lists without a letter each, where `l` is already **Limits**. A view per list matches the window's tabs |
| A failed action or note shows in the error colour as a whole | A pane line has one colour, and the failure is what the player scans for |
| A scrolled-up view finds its line by its number, and numbers only grow down the list | Older pages add lines above, and the marker and a failure add lines between, so a count from the list's first line would land the view on another line |
| The pane pages back from the view's oldest line, with no key of its own | The window loads a page at its list's top, and PgUp and Home already go there. A key of its own would be one more to learn for the same move |
| A scrolled-up view holds a line's number, not its place in the pane | A full pane drops its oldest line on each new one, so a place in the kept lines would move the view by a line on each new line |
| The views are the full screen's, not the pane's | The line console prints each line once, and the terminal scrolls it. A view in the pane would be state that the line console never reads |
| A count row covers an edge row, and the rows under it stay where they are | Whether a count shows depends on the rows the pane shows. A pane that shrank for a count row would move those rows, and could change the count |
| The keys scroll by rows, and the count rows count lines | A long line wraps onto many rows, so a page of lines could pass the pane's height. Rows change with each resize, and a line is what the log file holds |
| A view that reaches the newest row follows again | A view held at the bottom would show no lines below and still not follow, which looks like following until the next line |
| The scroll keys are the pane's, not rows of the key table | The key table holds control calls, matched against the status's actions, and the line console reads it too. Scrolling is a view of the full screen only |
| The footer labels each of the pane's keys only while it acts | Nobody guesses the keys without a hint, and End is the one way back to following once the pane is scrolled up. A label for a key that does nothing would break the key table's rule for its labels |
| PgUp and PgDn share one label | Both act while the lines don't fit, and a label for each would take footer room that a narrow terminal gives to the pane |
| PgUp, PgDn, Home, and End scroll, and the mouse wheel doesn't | The wheel needs mouse reporting, which turns off the terminal's own text selection in most terminals, so nobody could copy a log line |
