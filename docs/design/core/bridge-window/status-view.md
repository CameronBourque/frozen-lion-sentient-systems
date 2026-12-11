# Status view

What the window shows while a run plays, and where each part comes from. Part of the [bridge window](README.md).

## Contents

While a run plays, the window shows:

- the header, with the [status summary](control/status-summary.md)'s parts,
- each agent action and its reason, from the `action` records in the [log](../logs.md),
- the newest log lines, with warnings and errors marked.

The page gets each one from the [control layer](control/README.md)'s events. It keeps the newest 500 log lines, and the log file keeps them all.

## Header

The header shows the title, then one field for each part of the status summary, each with its label: **Model**, **Phase**, **Turn**, and a field for each session limit that shows. A limit's field shows the count over the limit, such as `41,200 / 2,000,000`, or the count alone when no limit is set.

- **Each status event.** `showHeader` in `ui/src/header.ts` replaces every field, so a part that the status drops, such as a cost limit removed, leaves the header.
- **Reached limit.** A reached limit's field has the `reached` class, which colors its value.
- **Turn.** Before a turn signal names a turn, **Turn** shows "none yet", so the fields after it don't move when one does.
- **Amounts.** Each limit's count and limit come from `SESSION_AMOUNTS` in `src/control/amounts.ts`, which the console's spend line uses too.
- **Text only.** The fields go into the page with `textContent`, so a model's id with markup in it stays text.

The fields wrap onto a second row in a window too narrow for one.

## Decisions

| Decision | Reason |
| --- | --- |
| The status view reads the log records the bridge already writes | The `action` and `model_call` records hold each reason and each call's cost, so the view needs no second source that could disagree with the log |
| The page keeps only the newest 500 log lines | A long run writes thousands of lines, and the page's memory comes from the game's. The log file keeps the full record |
| The header shows the parts of the status summary, not the player whose turn it is | The status names the turn but no player. The window plays one agent in phase 3, so the turn is the agent's |
| Each status event replaces every header field | A status is a whole snapshot. Replacing the fields leaves no field from an older status, and the header has fewer than ten |
| The turn keeps its field before the first turn signal | A field that showed up later would move the limits to its right while the user reads them |
| The page writes text with `textContent`, never markup | A model's id and, later, a log line come from outside the page. The CSP refuses inline scripts, and text keeps them from adding elements at all |
| The header's layout is private to `header.ts`, and its tests read the DOM | Only `showHeader` has an importer, and lint refuses an export that only tests import. happy-dom gives the tests the DOM that the webview has |
