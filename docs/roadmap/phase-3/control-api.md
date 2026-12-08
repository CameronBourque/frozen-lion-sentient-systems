# Control API

Serve the control layer on localhost with `--window`, for the bridge window. Part of [phase 3](README.md).

## Tasks

1. **Server and status.** Add `--window` to `startConfig` in `src/load-config.ts`. With it, `src/control/window/http.ts` serves on `127.0.0.1` at port 0, prints `READY <port> <token>`, and answers `GET /status`.

   It checks the token, the `Host` header, and the CORS origins that [control.md](../../design/core/bridge-window/control.md#control-api) lists. With `--window`, the bridge runs no console menus or keys. Commit: `feat(core): serve the run status on localhost with --window`.
2. **Commands.** Add `POST /start`, `/stop`, `/pause`, `/resume`, `/limits`, `/turns`, `/use-config-value`, and `/quit`, each with a zod body schema. A refused value returns status 400 with the control layer's message. Commit: `feat(core): start, stop, and set limits over the control API`.
3. **Events.** Add `GET /events`, which streams status changes and log records as server-sent events, one `data:` line of JSON each. A client that disconnects is removed. Commit: `feat(core): stream run events over the control API`.
4. **Stdin.** With `--window`, a `quit` line on stdin calls `quit()`, and the end of stdin stops the run and exits. Commit: `feat(core): exit the windowed bridge when its app goes away`.

## Done when

Tests call each route through `node:http` with and without the token, with a wrong `Host`, and with a refused value. A test closes stdin and the bridge exits with code 0.

## Record

- [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md): add the route list and `--window`.
- [design/core/settings.md](../../design/core/settings.md): add `--window` to the options.
