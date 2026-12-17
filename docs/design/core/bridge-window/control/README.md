# Control layer

The bridge code that the window and the console share, and the localhost API that serves it to the window. Part of the [bridge window](../README.md).

| File | Covers |
| --- | --- |
| [session.md](session.md) | The bridge session, the game and model links, and the connection, apart from the run's phase |
| [session-store.md](session-store.md) | The store that holds the session's state and sends the status when it changes |
| [actions.md](actions.md) | Which calls act now, and the reason for each one that doesn't |
| [runs.md](runs.md) | How **Start**, **Stop**, and **Quit** start, end, and resume runs |
| [setup.md](setup.md) | The applied setup that the next start plays, the setup form over the setup module, the API key, and the ChatGPT sign-in |
| [limits.md](limits.md) | The turn count and spending limits that you set for a session, and what the session counts toward them |
| [status-summary.md](status-summary.md) | What the front ends show of the status, as parts that each one lays out |
| [control-api.md](control-api.md) | The localhost API that serves the control layer to the window, and the app's lines on stdin |

## Calls

`src/control/` holds every step that the window and the console share. Neither one starts a run, stops it, or changes a setting except through it. The console's own files are in `src/control/console/`, and the window's in `src/control/window/`.

`createControl` in `src/control/control.ts` creates the [session store](session-store.md) and joins the calls of each part, which each read and set the store:

- `sessionCalls` in `src/control/session.ts`, the [session](session.md) calls and the status.
- `runCalls` in `src/control/runs.ts`, the [run](runs.md) calls and the core mod's events.
- `connectionCalls` in `src/control/connection.ts`, the [connection](session.md#connection) calls.
- `limitsCalls` in `src/control/limits.ts`, the [limits](limits.md) calls.
- `setupCalls` in `src/control/setup.ts` and `signInCalls` in `src/control/sign-in.ts`, the [setup](setup.md) calls.

The control layer has these calls:

- `status()`, a snapshot: the [session](session.md), the game link, the [model wait](session.md#model-link), the [connection](session.md#connection), the run's phase (`idle`, `running`, `paused`, or `stopping`).

  It also holds the [setup state](setup.md#applied-setup), the [sign-in state](setup.md#sign-in), the [actions](actions.md), the applied setup's model and run mode, the turn, and the [limits](limits.md#status) with the session's count toward them.

  The model says whether it has a price, for the [cost limits](limits.md#limit-rows). The status also names the noisiest [log level](../../bridge/logs.md) the logger writes, so a front end knows whether the log holds the agent actions.
- `ready()`, which marks the front end attached, as the [session](session.md) describes,
- `connect(kind, { save })`, which chooses the built-in agent or MCP, and `toMainMenu()`, which chooses neither, as the [connection](session.md#connection) describes,
- `applySetup(choice, { save })`, which checks a [setup choice](../../picker/setup-module.md#check) and applies it for the next start, as the [applied setup](setup.md#applied-setup) describes,
- `setupOptions()` and `signInOptions({ mode, provider })`, which give the menus and the form the [setup module's](../../picker/setup-module.md) run modes, providers, and sign-ins,
- `keepSignIn()`, the saved answer to keeping a plan's [sign-in](setup.md#sign-in), and `savedSetup()`, the config file's model, which the setup form starts on with no setup applied,
- `apiKey(provider)`, which gives the form the key a provider plays on, as the [API key](setup.md#api-key) says,
- `modelOptions(listed)`, which reads the provider's models for the menus and the form, from the lists that `applySetup` checks against too, as the [model lists](setup.md#model-lists) describe,
- `setKeepSignIn(keep)`, which saves whether to keep a plan's sign-in and moves the plan's tokens on or off the disk at once, and `signIn(provider)`, which signs in to the provider's plan, as [sign-in](setup.md#sign-in) describes,
- `start()`, which starts a run from the turn in progress, as [runs.md](runs.md) describes,
- `pause()` and `resume()`, which hold the run between its steps and play it on, as the [pause](../../../agents/turn-loop/stopping.md#pause) describes,
- `stop()`, which stops the run as the stop key does, also while it is paused, and resolves once the run has stopped,
- `setLimits(limits, { save })`, which checks and applies the turn count and the [spending limits](../../../agents/turn-loop/stopping.md), and saves them to the config file with `save`, and `useConfigValue(name)`, which removes a limit's override, as [limits.md](limits.md) describes,
- `setApiKey(provider, key)`, which holds a key for the session until a saved setup with its provider writes it to the [config file](../../bridge/settings.md), as the [API key](setup.md#api-key) describes,
- `quit()`, which stops the run and exits the bridge,
- `onStatus(listener)`, which sends each status change until the call it returns stops it, and `onEvent(event)`, which passes the core mod's events to the run's turns.

`createControl` takes `exit`, which closes the bridge, and `exitAfterStop`, which exits it once any run stops. `quit()` and `exitAfterStop` exit it only once between them.

Both set what follows a stop: the run goes idle, or the bridge exits. A `quit()` during a stop in progress changes it to the exit. A stop that leads to the exit calls `exit` before the run goes idle, so the status never shows `idle` before the bridge closes.

Each call that can refuse returns a `ControlResult`, `{ ok: true }` or `{ ok: false, errors: [...] }`, with the action's reason or the values it can't take. A refused setup also names the field each error is about.

It also sends events: each status change, from the [session store](session-store.md). The [feed](../page/feed/README.md) in `src/control/feed.ts` sends the current game's log records at the config file's `logLevel` or quieter.

## Decisions

| Decision | Reason |
| --- | --- |
| A paused run is a phase of its own, not a flag beside `running` | The status line, the keys, and **Start** each read one phase. A paused run can't be started again, and a stop ends it as it ends a run that plays |
| A stop reads what follows it, idle or the exit, when it ends | `exitAfterStop` and a quit both end in an exit, so one value covers both, and a quit during a stop still counts. A bridge that went idle before it exited printed status lines whose keys no longer did anything |
| Every call refuses in one shape, `errors` | The window gets each refusal over HTTP, and the console shows it in the log. One shape needs no adapter for each call in either front end |
| Each part's calls live in that part's file, and `createControl` joins them | A control feature then edits its own file, and its test needs only a store and the calls. With every call in `createControl`, each feature edited it and the one test file that drove every call |
| One control layer for the window and the console | Two front ends that each drive the bridge drift apart. With one layer, a new setting reaches both, and the tests cover it once |
| The console's and the window's files each have a subfolder of `src/control/` | Each front end adds several files in this phase. Apart, the shared layer stays easy to find, and a file's folder says which front end it serves |
