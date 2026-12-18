# Control API error after the reply started

A control API call that throws after its reply's headers went out makes the 500 handler throw too, and that second error has no handler.

This debt blocks no phase or step. No route is known to throw after its headers today.

## Now

- Each route in `packages/core/bridge/src/control/window/http.ts` returns its answer, and `writeAnswer` alone writes it, as **Control API** in [design/core/bridge-window/control/control-api/README.md](../design/core/bridge-window/control/control-api/README.md) says.
- `writeAnswer` turns a body into JSON before `writeHead`, and an event stream reads and turns its first events into text before its headers. A body that can't be sent, or a status read that throws, fails before the headers and gets 500.
- An event stream's later events are sent from the status and feed listeners, after the headers. A later event that can't be turned into JSON, such as one with a `BigInt` or a cycle, throws in whoever fired the status change or the log record, not in the request.
- The 500 handler in `startControlHttp` calls `writeAnswer` whether or not the headers went out. When they did, its `writeHead` throws `ERR_HTTP_HEADERS_SENT`. The promise that `.catch` returns rejects with no handler, and Node ends the bridge on an unhandled rejection.

## Proposal

Write every answer from one place, so each step that can fail comes before the headers. Guard the steps that must come after: each later event, and the 500 handler, close the request instead of throwing.

A failed event stream only closes, with no last event that says why. The page doesn't reconnect, so a last event would explain a window that still can't recover. The log has the reason.

## Tasks

1. **One writer.** Each route returns its answer, a status and a body or an event stream, and `writeAnswer` writes it, with the JSON and the first events made before the headers. Commit: `refactor(core): answer each control API route from one writer`.
2. **Close after the headers.** A later event that throws, or a 500 after the headers, logs `control_request_failed` and destroys the request. Test each failure in **Now**. Delete this file and its row. Commit: `fix(core): close a control API request that fails after its headers`.

## Done when

A route that throws after its headers went out closes that request, logs `control_request_failed`, and the bridge keeps serving, and a test covers it.
