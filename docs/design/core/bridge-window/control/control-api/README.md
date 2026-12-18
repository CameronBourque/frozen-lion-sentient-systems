# Control API

The localhost API that serves the control layer to the window: how the page finds it, its routes, and their replies. Part of the [control layer](../README.md).

| File | Covers |
| --- | --- |
| [events.md](events.md) | The event stream that sends the window the status and the feed |
| [access.md](access.md) | Who can call the control API, and the app's lines on stdin |

With `--window`, the bridge connects to the game and waits `idle`, with no setup applied, until the window applies one and starts a run. It reads no keys, and the picker asks nothing in the terminal. A stop leaves the run idle, so the window can start it again.

`src/control/window/http.ts` serves the control layer over HTTP on `127.0.0.1`, on a port the OS picks. Once it listens, the bridge prints `READY <port> <token>` on stdout, and the app passes the line to the page. Log lines share stdout, so the app looks for the line that starts with `READY`.

The app keeps the address for its `bridge_address` command, and sends it in a `bridge-ready` event. The page's `connect()` in `ui/src/bridge.ts` listens for the event, then asks the command, and takes whichever answers.

It gives back a request function that adds the base URL and the [token](access.md) to each `fetch`, and `findAgain()`, which asks the app for the address again. Each request goes to the address found last.

## Routes

- `GET /status` returns the snapshot, and `GET /records` the feed's records. `src/control/window/http.ts` serves each other [read](../README.md#reads) in `READS` at `GET /<name>`, with its `input` from the query, and replies with what it gives:

| Route | Query | Call |
| --- | --- | --- |
| `GET /setup-options` | none | the `setup-options` read |
| `GET /api-key` | `provider`, such as `?provider=openai` | the `api-key` read, as `{ "key": "..." }` |
| `GET /saved-setup` | none | the `saved-setup` read, the config file's model with no price, such as `{ "mode": "api-key", "provider": "openai", "id": "gpt-5", "effort": "low" }` |
| `GET /keep-sign-in` | none | the `keep-sign-in` read, as `{ "keep": true }` |
| `GET /sign-in-options` | `mode` and `provider`, such as `?mode=agent-sdk&provider=anthropic` | the `sign-in-options` read |
| `GET /models` | `mode`, `provider`, and an optional `signIn` | the `models` read, which may answer with the list's error |
| `GET /records` | `list`, which is `actions`, `notes`, or `logs`, a cursor's `file` and `offset`, and a `count` from 1 to 500 | The feed's [page](../../page/feed/pages.md#pages), as `{ "entries": [...], "more": true }`. A cursor in a file that the current game's records aren't in gets 400 |

- It serves each [command](../README.md#calls) in `COMMANDS` at `POST /<name>`, with its `input` as the JSON body, and an empty body counts as `{}`. A new command or read is served with no change to `http.ts`:

| Route | Body | Call |
| --- | --- | --- |
| `POST /start` | none | the `start` command |
| `POST /stop` | `{ "reason": "The window stopped the run" }` | the `stop` command, which logs the reason |
| `POST /pause` | none | the `pause` command |
| `POST /resume` | none | the `resume` command |
| `POST /limits` | any of the limits in [limits.md](../limits.md) and an optional `save`, such as `{ "turnsPerSession": 3, "costPerSession": 5, "save": true }` | the `limits` command, with `save` false when it is left out |
| `POST /use-config-value` | `{ "name": "costPerSession" }` | the `use-config-value` command |
| `POST /connect` | `{ "kind": "mcp" }`, or `agent` | the `connect` command |
| `POST /main-menu` | none | the `main-menu` command |
| `POST /sign-in` | `{ "provider": "openai" }` | the `sign-in` command |
| `POST /keep-sign-in` | `{ "keep": true }` | the `keep-sign-in` command |
| `POST /api-key` | `{ "provider": "openai", "key": "sk-..." }` | the `api-key` command |
| `POST /setup` | the [setup choice](../../../picker/setup-module.md#check) and an optional `save`, such as `{ "mode": "api-key", "provider": "openai", "id": "gpt-5", "effort": "low", "save": true }` | the `setup` command, with `save` false when it is left out |

- `GET /events` streams the status and the feed, as [events.md](events.md) says.

## Replies

- A call replies with the status once its command replies. A [command that goes on](../README.md#calls), such as a start, a stop, or a sign-in, replies once nothing can refuse it, without waiting for its `done`. The [events](events.md) show the rest.
- A command that doesn't act gets 400 with its action's reason.
- The control API serves no `quit`, since the window [quits through the app](../../page/screens.md), which can kill a bridge that hangs. A `quit` served here would also close the connection that its own reply goes out on.
- `POST /setup` replies once the setup is checked. `POST /sign-in` replies at once with a refusal, or once the status shows the sign-in waiting, and the status and the log say why a sign-in that ran failed.
- A body or a query of the wrong shape, or a value the control layer refuses, gets 400 and `{ "errors": [...] }`, with the message the console gets. A refused setup also names the field each error is about, in `problems`.
- Zod schemas check only the shape. A command's body is the `input` of its [declaration](../actions.md), and a read's query the `input` of its [declaration](../README.md#reads).
- Each route returns its answer, which `writeAnswer` alone writes, with its JSON or first events made before the headers. A call that throws by then gets 500 with its error and logs `control_request_failed`. The bridge keeps serving.
- A request that fails after its headers, such as an [event stream](events.md), logs `control_request_failed` and is closed.

## Page client

The page's client in `ui/src/bridge.ts` takes a command or read by its name, typed from `COMMANDS` and `READS`, so a wrong name or input fails `tsc`:

- `call(request, name, input)` posts the input as JSON to `/<name>` and gives the errors and `problems` of a command that didn't act, or none. An answer that isn't 2xx and has no errors, or a request that fails, still gives one error that says what happened.
- `read(request, name, input)` gets `/<name>` with the input as its query, leaving out a field with no value, and gives the read's reply with its declared type.
- `readPath(request, path)` gets a path that no read declares, such as `GET /records`.

## Decisions

| Decision | Reason |
| --- | --- |
| The page calls commands and reads by name, typed from the declarations, not by path | The page imports the lists' types only, so it bundles no zod. A path written as text, or a body of the wrong shape, failed only at run time, as a 404 or a 400 |
| `GET /api-key` gives the page the key itself | The user checks the key the provider plays on, which may come from the environment. The bridge serves only its own page, on loopback, behind the token |
| The page listens for `bridge-ready` before it asks `bridge_address` | A READY line that comes between an answer of none and the listen would never reach the page. Listening first leaves no gap |
| `connect()` gives a request function, not the port and token | Every request needs the same base URL and `Authorization` header, so one place adds them and the token stays out of the rest of the page |
| Each request reads the address found last | A bridge that moves, such as a remote one that restarts with a new token, needs no new request function in each view |
| The page uses the Tauri API on `window.__TAURI__` and types the part it calls | `withGlobalTauri` puts it there, so the page bundles no Tauri package, and the page build refuses packages |
| `http.ts` serves the `COMMANDS` and `READS` lists, with no route of its own for each | A command's path is its name, and its body is its declared `input`, so the route can't drift from the command. A new command or read is served once it is declared |
| The page talks to the bridge over localhost HTTP, not through Tauri's IPC | Each IPC call would need a Rust command that forwards it, so every new button would add Rust code. The console's control layer is already in the bridge |
| With `--window`, the bridge connects but starts no run until the window asks | The window sets up the model and limits before the first run, as the console's picker does at startup. The picker can't ask in a terminal that nobody watches |
| A call replies once it is made, not once a start or a stop ends | A stop waits for the Lua command in progress, and a start for the resync. The events already report each phase, so a reply that waited would only hold the request open |
| `POST /sign-in` doesn't wait for the browser | The browser may take up to five minutes. A refusal comes before the wait, so the reply still carries it, and the status and the log report the rest, as for a start |
| `POST /setup` waits for the check | The check takes about one request for the model list, often none, since the [model lists](../setup.md#model-lists) keep the form's. The form shows each refusal on its field, which only the reply carries |
| The reads are `GET` routes with their input in the query | They change no setting, so the page can read them again as the form changes, and a query keeps them apart from the commands |
| A failed model list answers 200, with the list's error | A list that fails is the answer the form shows on the model field, not a request the page got wrong |
| A call that throws gets 500, and the bridge keeps serving | A call now waits on the control layer, so a thrown error would end the request with no reply, and nothing else can drive the bridge |
| Routes return answers that one function writes | Each step that can fail comes before the headers, while a 500 can still go out |
