# Control API error after the reply started

A control API call that throws after its reply's headers went out makes the 500 handler throw too, and that second error has no handler.

This debt blocks no phase or step. No route is known to throw after its headers today, so pick it up with the next change to the routes.

## Now

- `sendJson` calls `res.writeHead(...)` before `JSON.stringify(body)` runs. A body that can't be turned into JSON, such as one with a `BigInt` or a cycle, throws after the headers went out.
- `streamEvents` writes its headers, then reads `control.status()`. A status read that throws there fails after the headers too.
- In both cases the 500 handler's `writeHead` throws `ERR_HTTP_HEADERS_SENT`. The promise that `.catch` returns rejects with no handler, and Node ends the bridge on an unhandled rejection.
- Each route in `packages/core/bridge/src/control/window/http.ts` returns its answer, and `writeAnswer` alone writes it, as **Control API** in [design/core/bridge-window/control/control-api/README.md](../design/core/bridge-window/control/control-api/README.md) says.

## Proposal

In the 500 handler, check `res.headersSent`. When the headers went out, log `control_request_failed` and call `res.destroy()` in place of `sendJson`. In `sendJson`, turn the body into JSON before `writeHead`, so a body that can't be sent fails before the headers.

## Questions

- Should a failed event stream end with a last event that says why, so the page shows it, or only close?

## Done when

A route that throws after its headers went out closes that request, logs `control_request_failed`, and the bridge keeps serving, and a test covers it.
