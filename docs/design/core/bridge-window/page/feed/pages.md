# Feed pages

The cursors that name the feed's records, and the pages of older records that the bridge reads back from the log files. Part of the [feed](README.md).

## Cursors

A record's cursor names where its line starts: `{ "file": "2026-10-23-181911.log", "offset": 4096 }`, the log file's name and the byte offset of the line in it. The feed makes it from the record's [place](../../../bridge/logs.md#record-places), which has the file's path.

The cursor names a record, not its count from the newest record, so the records that arrive later don't move it.

## Pages

`page({ list, cursor, count })` on the feed reads the records of a list before a cursor, from the files that hold the current game's records. The [control API](../../control/control-api.md) serves it as `GET /records`.

- **Files.** The page reads the cursor's file back from the cursor's offset, then each older file of the feed's files whole, back to the first. A cursor whose file isn't one of the feed's files is refused, so a page never reads another game or a file the feed didn't list.
- **Reading back.** `readBefore` in `src/control/feed-pages.ts` reads each file from its end in 64 KiB chunks, and splits the lines on their newline bytes. A page reads only as far back as its records go.
- **Records.** Each record comes with its cursor, oldest first, and the page has at most `count`, which is 500 at most. `more` says whether the files hold an older record of the list. The reader finds it by reading one record past the page.
- **Lines that aren't records.** A line that isn't JSON, or lacks a record's fields, is skipped. The logger writes each line whole, so only a write cut short leaves one.

## Decisions

| Decision | Reason |
| --- | --- |
| A cursor names the file, not its path | The page can only name a file that the feed lists, so `GET /records` can't read any other file. The cursor doesn't show the user's folders |
| The feed reads pages back from the cursor's offset, a chunk at a time | A game's file at `debug` grows by many megabytes, and a page of the newest records needs only its end |
| `more` comes from reading one record past the page | A page needs no count of the list, which would read the whole game's files |
| The feed learns its files from its records' places | The files that hold a game's records are the files its records name, with no second list that a load or a failed file could leave behind |
| A record with no cursor ends the feed's files | Those records are in no file, so reading back through the older files would show the records on each side as if nothing came between |
