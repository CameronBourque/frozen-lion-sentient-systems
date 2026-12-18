# Events

The event stream that sends the window the status and the feed. Part of the [control API](README.md).

`GET /events` streams these events as server-sent events, one `data:` line of JSON each:

- `{ "type": "status", "status": ... }`, with the snapshot.
- `{ "type": "feed", "actions": [...], "notes": [...], "logs": [...] }`, with the [feed](../../page/feed/README.md)'s lists.
- `{ "type": "log", "record": ..., "cursor": ... }`, with a [log record](../../../bridge/logs.md) and its [cursor](../../page/feed/pages.md#cursors).

Each entry in a `feed` event's lists has the same `record` and `cursor`. A record that no log file holds has no `cursor`.

- The first event is the status at the time, so the page needs no `GET /status` first. The feed's lists come next, and a `feed` event later replaces the lists, as when a game loads.
- The page reads the stream with `fetch`, not `EventSource`, because `EventSource` can't send the `Authorization` header. A client that disconnects stops getting events.
- `readEvents()` in `ui/src/events.ts` yields the events of the response's body in order, and ends when the stream does. It joins the data lines of an event, skips other fields and comments, and warns and skips an event that isn't JSON.

## Decisions

| Decision | Reason |
| --- | --- |
| The page reads the events as an async generator | The page's loop is one `for await`, which ends with the stream. Chunks that end inside a line or a character join before an event is parsed |
| An event that isn't JSON is skipped with a warning | One bad event shouldn't end the feed, and the next status event brings the page up to date |
