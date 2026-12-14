# Phase 3: window feed steps

The finished steps of [phase 3](../README.md) that build on the feed of the [window main screen](window-screens.md#window-main-screen). The step table's `#` column sets their order.

## Window feed pages

Pull request: feat(core): page back through the bridge window's feed.

It let each list of the window's feed scroll back past its newest 500 records, through the current game's log files, while live records keep arriving.

- **Places and cursors.** The logger gives each record's listeners the record's place, its log file's path and the byte offset of its line. The feed turns it into the cursor the page sees, which names the file and not its path.
- **Feed's files.** The feed keeps the files that hold the current game's records. A load empties them, an exit keeps the game's file, and a record that no file holds starts them again after it.
- **Pages.** `GET /records` reads a list's records before a cursor, back through the feed's files in 64 KiB chunks. It refuses a cursor in a file the feed doesn't list, so a page never shows another game.
- **Scrolling back.** At its top, a list loads the page before its oldest record. While it is scrolled up, live records go under a **New records** marker. Back at the bottom, or on a `feed` event, it drops the loaded pages and keeps the newest 500.
- **Scroll anchoring.** The lists turn off the browser's scroll anchoring. Off the very top, the browser and the list each moved the list by the page's height, which landed it at the bottom and dropped the pages.
- **Live check.** On 2026-12-14, with the lists cut to 30 records for the test, scrolling up in **Agent actions** reached the game's first action, a city founded with `unit_action`. The jump to the bottom showed there, and turning off the anchoring fixed it.

Where the results live:

- The cursors, the feed's files, the pages, and scrolling back are in [page/feed/](../../../design/core/bridge-window/page/feed/README.md).
- The record places are in [logs.md](../../../design/core/bridge/logs.md#record-places), and `GET /records` is in [control/control-api.md](../../../design/core/bridge-window/control/control-api.md).
