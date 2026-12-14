# Window feed pages

Page back through the current game's records in the window's feed, past the newest 500, while live records keep arriving. Part of [phase 3](README.md).

## Tasks

1. **Record cursors.** Give each record in the `log` and `feed` events a cursor: its log file's name and its line's byte offset. The bridge keeps the log files that hold the records since the last `LOAD_READY` line, or since the launch before any load, as the feed's files.

   A cursor names the record, not a position from the newest, so live records don't move a page. A record that no log file holds has no cursor, and the feed's files start again after it. Commit: `feat(core): give the feed's log records a cursor`.
2. **Pages route.** `GET /records` takes the list, `actions` or `logs`, a cursor, and a count of at most 500. It reads the feed's files back from the cursor and returns the older records with their cursors, and whether any are older still.

   The route refuses a cursor whose file isn't one of the feed's files. It never reads past the first one, so a page never shows another game.

   A log file that the logger couldn't write ends the pages at the oldest record the bridge holds. Commit: `feat(core): read older log records over the control API`.
3. **Scroll back.** Scrolling to the top of a list loads the page before its oldest record. While you are scrolled up, live records wait under a "new records" marker. Back at the bottom, the page drops the loaded pages and keeps the newest 500.

   A `feed` event drops the loaded pages too. Commit: `feat(core): scroll back through the feed in the bridge window`.

## Done when

In a game whose agent played more than 500 actions, scrolling up in **Agent actions** reaches the game's first action, and new actions show under the marker meanwhile. After an exit to the main menu and a load of another save, the pages stop at that load.

## Record

- [design/core/bridge-window/page/feed.md](../../design/core/bridge-window/page/feed.md): scrolling back, the marker, and the loaded pages.
- [design/core/bridge-window/control/control-api.md](../../design/core/bridge-window/control/control-api.md): the cursor and `GET /records`.
- [design/core/bridge/logs.md](../../design/core/bridge/logs.md): the feed's files.
