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
- The record places are in [logs.md](../../../design/core/bridge/logs.md#record-places), and `GET /records` is in [control/control-api/README.md](../../../design/core/bridge-window/control/control-api/README.md).

## Window agent notes

Pull request: feat(core): show the agent's notes in the bridge window.

It gave the agent's plan, journal entries, decisions, and results a **Notes** tab of their own, and named each action and note in words.

- **Typed notes.** The `plan`, `journal`, `decision`, and `decision_result` records joined the event table, each with `failure` when it wasn't saved. The failure is the text the tool gives the model, and a result for an unknown decision id fails too.
- **List table.** One table in `src/control/views/feed-lists.ts` gives each list its events and its level. `logs` takes every other record, and the bridge and the page build their lists and tabs from it.
- **Notes tab.** **Notes** sits between **Actions** and **Logs**, with each note's kind and text, a decision's reason muted under it, and a note that wasn't saved marked. Each tab is off below its list's level, and **Actions** and **Notes** turn off together.
- **Kinds in words.** Actions and notes show their kind in words, such as **End turn**. `unit_action`, `decide_city`, and `spy_mission` log the action they took as `order`, so `found_city` shows as **Found city**. The tabs dropped "Agent".
- **Doc split.** The feed's design grew past the length limit and became the `page/feed/` folder.
- **Live check.** On 2026-12-14, with `gpt-6.2-sol`, **Notes** showed the plan, decision 1 with its reason, and its result as the agent wrote them. The reason first showed in the failure's red, and now shows muted.

  With `logLevel: info`, **Actions** and **Notes** were both off. A `record_result` for decision 99, called over MCP, showed marked with "No decision has the id 99."

Where the results live:

- The list table and the notes list are in [page/feed/lists.md](../../../design/core/bridge-window/page/feed/lists.md), and the tabs, the kinds, and the off state are in [page/feed/frame.md](../../../design/core/bridge-window/page/feed/frame.md#feed-frame).
- The note events and their `failure` are in [logs.md](../../../design/core/bridge/logs.md#notes), and `order` is in [mcp-server/tools.md](../../../design/core/mcp-server/tools.md).
