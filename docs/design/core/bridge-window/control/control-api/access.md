# Access

Who can call the control API, and the app's lines on stdin, which quit the bridge. Part of the [control API](README.md).

The token is 32 random hex characters, made on each start, and it never goes into a file or the log.

- Every request needs `Authorization: Bearer <token>` and a `Host` of `127.0.0.1:<port>`, which blocks DNS rebinding. CORS allows only the Tauri origins, `http://tauri.localhost` on Windows and `tauri://localhost` on the others.
- A wrong `Host` or `Origin` gets 403, a missing or wrong token 401, and an unknown method and path 404. A preflight `OPTIONS` from a Tauri origin gets 204 with no token, because the browser sends none with it.
- The token check compares in constant time, so the reply's timing gives no part of the token away.
- A body over 16 KiB gets 413 before the rest is read, since no body the window sends comes near it.
- A server that can't start logs the error and quits the bridge, because nothing else can drive it.

## Stdin

`src/control/window/stdin.ts` reads the app's lines on stdin. A `quit` line runs the `quit` command, and the end of stdin runs it too, so no bridge outlives a crashed app. Any other line logs a warning, and the bridge keeps running.

## Decisions

| Decision | Reason |
| --- | --- |
| A random port, a token from stdout, and a `Host` check | The port never clashes with the game's or `mcpPort`. Only the app reads the bridge's stdout, so another program on the machine or a web page can't call the bridge |
| A quit runs after its reply goes out | The exit closes every connection, which would cut off a reply still being sent |
| The bridge exits when its stdin closes | Tauri can't run cleanup code when the app is killed. The closed pipe still stops the bridge, as the [finding](../../../../../findings/tauri-window/window.md#what-we-know-now) shows |
