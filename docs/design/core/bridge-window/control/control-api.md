# Control API

The localhost API that serves the control layer to the window, and the app's lines on stdin. Part of the [control layer](README.md).

With `--window`, the bridge connects to the game and waits `idle`, with no setup applied, until the window applies one and starts a run. It reads no keys, and the picker asks nothing in the terminal. A stop leaves the run idle, so the window can start it again.

`src/control/window/http.ts` serves the control layer over HTTP on `127.0.0.1`, on a port the OS picks. Once it listens, the bridge prints `READY <port> <token>` on stdout, and the app passes the line to the page. Log lines share stdout, so the app looks for the line that starts with `READY`.

The token is 32 random hex characters, made on each start, and it never goes into a file or the log.

- `GET /status` returns the snapshot. Each call is a `POST` with a JSON body, and an empty body counts as `{}`:

| Route | Body | Call |
| --- | --- | --- |
| `POST /start` | none | `start()` |
| `POST /stop` | none | `stop()` |
| `POST /pause` | none | `pause()` |
| `POST /resume` | none | `resume()` |
| `POST /limits` | any of the limits in [limits.md](limits.md), such as `{ "turnsPerSession": 3, "costPerSession": 5 }` | `setLimits(limits, { save: false })` |
| `POST /use-config-value` | `{ "name": "costPerSession" }` | `useConfigValue(name)` |
| `POST /quit` | none | `quit()`, once the reply has gone out |

- A call replies with the status once it is made, without waiting for a start or a stop to end. The events show the rest.
- A body of the wrong shape, or a value the control layer refuses, gets 400 and `{ "errors": [...] }`, with the message the console gets. The zod body schemas in `src/control/window/http.ts` check only the shape. A body over 16 KB gets 413.
- `GET /events` streams the events as server-sent events, one `data:` line of JSON each: `{ "type": "status", "status": ... }` with the snapshot, or `{ "type": "log", "record": ... }` with a [log record](../../logs.md). The first event is the status at the time, so the page needs no `GET /status` first.
- The page reads the stream with `fetch`, not `EventSource`, because `EventSource` can't send the `Authorization` header. A client that disconnects stops getting events.
- Every request needs `Authorization: Bearer <token>` and a `Host` of `127.0.0.1:<port>`, which blocks DNS rebinding. CORS allows only the Tauri origins, `http://tauri.localhost` on Windows and `tauri://localhost` on the others.
- A wrong `Host` or `Origin` gets 403, a missing or wrong token 401, and an unknown method and path 404. A preflight `OPTIONS` from a Tauri origin gets 204 with no token, because the browser sends none with it.
- A server that can't start logs the error and quits the bridge, because nothing else can drive it.

`src/control/window/stdin.ts` reads the app's lines on stdin. A `quit` line calls `quit()`, and the end of stdin calls it too, so no bridge outlives a crashed app. Any other line logs a warning, and the bridge keeps running.

## Decisions

| Decision | Reason |
| --- | --- |
| The page talks to the bridge over localhost HTTP, not through Tauri's IPC | Each IPC call would need a Rust command that forwards it, so every new button would add Rust code. The console's control layer is already in the bridge |
| A random port, a token from stdout, and a `Host` check | The port never clashes with the game's or `mcpPort`. Only the app reads the bridge's stdout, so another program on the machine or a web page can't call the bridge |
| With `--window`, the bridge connects but starts no run until the window asks | The window sets up the model and limits before the first run, as the console's picker does at startup. The picker can't ask in a terminal that nobody watches |
| A call replies once it is made, not once a start or a stop ends | A stop waits for the Lua command in progress, and a start for the resync. The events already report each phase, so a reply that waited would only hold the request open |
| A quit runs after its reply goes out | The exit closes every connection, which would cut off a reply still being sent |
| The bridge exits when its stdin closes | Tauri can't run cleanup code when the app is killed. The closed pipe still stops the bridge, as the [finding](../../../../findings/tauri-window.md#what-we-know-now) shows |
