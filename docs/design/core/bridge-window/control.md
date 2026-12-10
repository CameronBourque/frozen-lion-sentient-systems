# Control layer

The bridge code that the window and the console share, and the localhost API that serves it to the window. Part of the [bridge window](README.md).

## Calls

`src/control/` holds every step that the window and the console share. Neither one starts a run, stops it, or changes a setting except through it. The console's own files are in `src/control/console/`, and the window's in `src/control/window/`.

The control layer has these calls:

- `status()`, a snapshot: the [session](#session-and-game-link), the game link, the run's phase (`idle`, `running`, `paused`, or `stopping`), the [setup state](setup.md#applied-setup), the [sign-in state](setup.md#sign-in), the [actions](#actions), the applied setup's model and run mode, the turn, and the [limits](limits.md#status) with the session's count toward them,
- `ready()`, which marks the front end attached, as the [session](#session-and-game-link) describes,
- `applySetup(choice, { save })`, which checks a [setup choice](../picker/setup-module.md#check) and applies it for the next start, as the [applied setup](setup.md#applied-setup) describes,
- `signIn(provider, { keep })`, which saves `keep` to the config file and signs in to the provider's plan, as [sign-in](setup.md#sign-in) describes,
- `start()`, which starts a run from the turn in progress, as [runs.md](runs.md) describes,
- `pause()` and `resume()`, which hold the run between its steps and play it on, as the [pause](../../agents/turn-loop/stopping.md#pause) describes,
- `stop()`, which stops the run as the stop key does, also while it is paused, and resolves once the run has stopped,
- `setLimits(limits, { save })`, which checks and applies the turn count and the [spending limits](../../agents/turn-loop/stopping.md), and saves them to the config file with `save`, and `useConfigValue(name)`, which removes a limit's override, as [limits.md](limits.md) describes,
- `saveApiKey(provider, key)`, which writes the key to `providers` in the [config file](../settings.md) and keeps its comments,
- `quit()`, which stops the run and exits the bridge.

`createControl` takes `exit`, which closes the bridge, and `exitAfterStop`, which exits it once any run stops. `quit()` and `exitAfterStop` exit it only once between them.

Both set what follows a stop: the run goes idle, or the bridge exits. A `quit()` during a stop in progress changes it to the exit. A stop that leads to the exit calls `exit` before the run goes idle, so the status never shows `idle` before the bridge closes.

It also sends events: each status change and each log record at the config file's `logLevel` or quieter.

## Session and game link

The status holds the bridge session and the game link apart from the run's phase, because each changes on its own. The game can drop during a run, and a quit can come in any phase.

- **Session.** It is `launching` until `ready()`, once the front end attaches. The console is attached before its setup, as the [launch order](launch.md#order) says, since a setup applies only after that. The window is attached once the control API listens, before the `READY` line. A second `ready()` does nothing.
- The session is `quitting` from a `quit()`, and from the start of a stop that exits the bridge. It never goes back to `ready`.
- **Game link.** It is `connected` between the tuner client's handshake and the next disconnect, from the client's `connected` and `disconnected` events, and `disconnected` the rest of the time.
- The link changes nothing in a run. A run that starts while the game is away waits for it, as [runs.md](runs.md) describes.

## Actions

`actions` in the status has one entry for each call that a front end makes: `start`, `stop`, `pause`, `resume`, `limits`, `setup`, `sign-in`, and `quit`. Each entry says whether the call acts now, and the reason when it doesn't.

`actionsFor` in `src/control/actions.ts` works them out from the session, the phase, the setup state, the sign-in state, and the session limit that is reached, with one rule for each action.

- A call does nothing while its action doesn't act. `setLimits`, `applySetup`, and `signIn` return the reason as their error, so the control API replies 400 with it.
- In a `ready` session, `start`, `setup`, and `sign-in` act in `idle`, `stop` in `running` and `paused`, `pause` in `running`, and `resume` in `paused`. `limits` and `quit` act in every phase.
- `start` acts only with a setup applied, and refuses with "No setup is applied" otherwise. It also refuses while a [session limit](limits.md#session-count) is reached, with the limit as its reason.
- While a setup is checked, `start`, `setup`, and `sign-in` don't act, so none races the check.
- While a sign-in waits, `setup` and `sign-in` don't act, since a setup check reads the plan's tokens and a second sign-in replaces them.
- While the session is `launching`, only `quit` acts, so a closed stdin or a control API that can't start still stops the bridge. While it is `quitting`, nothing acts, and a second `quit()` resolves with the first.
- The bridge's own stops, from a quit, the turn count, a turn, and the game's end, read only the phase, so a quit stops the run after it sets the session.
- `actions` covers only the calls. The console's Enter and Ctrl+C keys aren't calls, and stay the console's own.

## Control API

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
- `GET /events` streams the events as server-sent events, one `data:` line of JSON each: `{ "type": "status", "status": ... }` with the snapshot, or `{ "type": "log", "record": ... }` with a [log record](../logs.md). The first event is the status at the time, so the page needs no `GET /status` first.
- The page reads the stream with `fetch`, not `EventSource`, because `EventSource` can't send the `Authorization` header. A client that disconnects stops getting events.
- Every request needs `Authorization: Bearer <token>` and a `Host` of `127.0.0.1:<port>`, which blocks DNS rebinding. CORS allows only the Tauri origins, `http://tauri.localhost` on Windows and `tauri://localhost` on the others.
- A wrong `Host` or `Origin` gets 403, a missing or wrong token 401, and an unknown method and path 404. A preflight `OPTIONS` from a Tauri origin gets 204 with no token, because the browser sends none with it.
- A server that can't start logs the error and quits the bridge, because nothing else can drive it.

`src/control/window/stdin.ts` reads the app's lines on stdin. A `quit` line calls `quit()`, and the end of stdin calls it too, so no bridge outlives a crashed app. Any other line logs a warning, and the bridge keeps running.

## Decisions

| Decision | Reason |
| --- | --- |
| A paused run is a phase of its own, not a flag beside `running` | The status line, the keys, and **Start** each read one phase. A paused run can't be started again, and a stop ends it as it ends a run that plays |
| The session and the game link are fields apart from the phase | A run can play while the game drops or the bridge quits. One phase for all three would need a value for each mix of them |
| Each call checks its own entry in `actions`, in place of its own phase check | A button that a front end draws as on and the call behind it read one rule, so they can't disagree. The reason a call refuses is the reason the front end shows |
| `actions` is a record by call name, not a list | A front end looks up the call it draws, and the type makes sure every call has an entry |
| The session is `launching` until the front end is attached | A front end that isn't attached yet can't act on the status, so a status from before then says so in place of `ready` |
| A stop reads what follows it, idle or the exit, when it ends | `exitAfterStop` and a quit both end in an exit, so one value covers both, and a quit during a stop still counts. A bridge that went idle before it exited printed status lines whose keys no longer did anything |
| One control layer for the window and the console | Two front ends that each drive the bridge drift apart. With one layer, a new setting reaches both, and the tests cover it once |
| The page talks to the bridge over localhost HTTP, not through Tauri's IPC | Each IPC call would need a Rust command that forwards it, so every new button would add Rust code. The console's control layer is already in the bridge |
| A random port, a token from stdout, and a `Host` check | The port never clashes with the game's or `mcpPort`. Only the app reads the bridge's stdout, so another program on the machine or a web page can't call the bridge |
| With `--window`, the bridge connects but starts no run until the window asks | The window sets up the model and limits before the first run, as the console's picker does at startup. The picker can't ask in a terminal that nobody watches |
| A call replies once it is made, not once a start or a stop ends | A stop waits for the Lua command in progress, and a start for the resync. The events already report each phase, so a reply that waited would only hold the request open |
| A quit runs after its reply goes out | The exit closes every connection, which would cut off a reply still being sent |
| The console's and the window's files each have a subfolder of `src/control/` | Each front end adds several files in this phase. Apart, the shared layer stays easy to find, and a file's folder says which front end it serves |
| The bridge exits when its stdin closes | Tauri can't run cleanup code when the app is killed. The closed pipe still stops the bridge, as the [finding](../../../findings/tauri-window.md#what-we-know-now) shows |
