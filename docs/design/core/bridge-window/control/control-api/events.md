# Events

The event stream that sends the window the status and the feed. Part of the [control API](README.md).

`GET /events` streams these events as server-sent events, one `data:` line of JSON each:

- `{ "type": "status", "status": ... }`, with the snapshot.
- `{ "type": "feed", "actions": [...], "notes": [...], "logs": [...] }`, with the [feed](../../page/feed/README.md)'s lists.
- `{ "type": "log", "record": ..., "cursor": ... }`, with a [log record](../../../bridge/logs.md) and its [cursor](../../page/feed/pages.md#cursors).

Each entry in a `feed` event's lists has the same `record` and `cursor`. A record that no log file holds has no `cursor`.

- The first event is the status at the time, so the page needs no `GET /status` first. The feed's lists come next, and a `feed` event later replaces the lists, as when a game loads.
- The page reads the stream with `fetch`, not `EventSource`, because `EventSource` can't send the `Authorization` header. A client that disconnects stops getting events.
- An event that can't be sent, such as one that isn't JSON, closes the stream and logs `control_request_failed`, with no last event that says why.
- `readEvents()` in `ui/src/events.ts` yields the events of the response's body in order, and ends when the stream does. It joins the data lines of an event, skips other fields and comments, and warns and skips an event that isn't JSON.

## Reopening

`keepLink()` in `ui/src/link.ts` holds the page's link to the bridge. It opens `GET /events` and passes each event to the views. The link counts as open once the first event comes, since a new stream starts with the full status and the feed's lists, so a reopened stream needs no other resync.

- **Lost.** When the stream ends, the request fails, the bridge answers with an error, or a view throws on an event, the link is lost. The page's [bridge line](../../page/README.md#bridge-line) shows the reason and the time of the next try.
- **Waits.** The first wait is 1 second, and each one after doubles, up to 30 seconds. A stream that opens sets the next wait back to 1 second.
- **Address.** Before each new try, the page asks for the bridge's [address](README.md) again, and the requests go there.
- **No end.** The page tries again for as long as it is open, with every answer, a 401 or 403 too.

## Decisions

| Decision | Reason |
| --- | --- |
| The page reads the events as an async generator | The page's loop is one `for await`, which ends with the stream. Chunks that end inside a line or a character join before an event is parsed |
| A stream that fails only closes | The page opens the stream again, and the new stream's first events bring it up to date. The bridge line shows what ended it, and the log has the error |
| The page opens the stream again, and never stops trying | A remote bridge can drop off the network or restart and come back. A local one ends the app when it exits, so no window waits on it |
| A refused stream is tried again too | The address asked for again may bring a new token, and the bridge line shows the answer, so a wrong token isn't silent |
| The first event marks the link open, not the response | A bridge that answers 200 and then fails to send the status hasn't brought the page up to date. Its wait keeps doubling |
| An event that isn't JSON is skipped with a warning | One bad event shouldn't end the feed, and the next status event brings the page up to date |
