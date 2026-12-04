# Bridge window

How you set up, start, stop, and watch an agent in a window instead of a terminal. A Tauri app shows the window and starts the bridge as its sidecar. The window and the console both drive the bridge through one control layer. Part of the [bridge](bridge.md).

## Parts

The bridge window has three parts:

- **The bridge**, the same executable that runs alone today. With `--window`, it serves the [control API](#control-api) on localhost and prints its address on stdout, in place of the console menus.
- **The app**, a Tauri 2 program in `packages/core/app/src-tauri/`. Its Rust code only starts the bridge as a [sidecar](../../glossary.md), passes its address to the page, and handles the window, the tray icon, and quitting. It holds no game or model logic.
- **The page**, plain HTML, CSS, and TypeScript in `packages/core/app/ui/`, which esbuild bundles. It talks to the bridge directly over the control API.

The bridge does the work and the window only shows it. So you can close the window during a run, and the bridge keeps playing with the app in the tray.

## Control layer

`src/control/` holds every step that the window and the console share. Neither one starts a run, stops it, or changes a setting except through it.

The control layer has these calls:

- `status()`, a snapshot: the phase (`setup`, `idle`, `running`, or `stopping`), the model and run mode, the turn, the turns left, the run's spend from `src/agents/spend.ts`, and the limits,
- `start()`, which starts a run from the turn in progress, as [Runs](#runs) describes,
- `stop()`, which stops the run as the stop key does today,
- `setLimits(limits)` and `setTurns(n)`, which check and apply the [spending limits](../agents/turn-loop/stopping.md) and the turn count, as [Limits](#limits) describes,
- `saveApiKey(provider, key)`, which writes the key to `providers` in the [config file](settings.md) and keeps its comments,
- `answer(questionId, choice)`, which answers the question the [picker](#setup) asks,
- `quit()`, which stops the run and exits the bridge.

It also sends events: each status change, each picker question, and each log record at the config file's `logLevel` or quieter.

## Control API

With `--window`, the bridge serves the control layer over HTTP on `127.0.0.1`, on a port the OS picks. It prints `READY <port> <token>` on stdout, and the app passes the line to the page. The token is 32 random hex characters, made on each start, and it never goes into a file or the log.

- Each call is a `POST` with a JSON body, and `GET /status` returns the snapshot.
- `GET /events` streams the events as server-sent events. The page reads it with `fetch`, not `EventSource`, because `EventSource` can't send the `Authorization` header.
- Every request needs `Authorization: Bearer <token>` and a `Host` of `127.0.0.1:<port>`, which blocks DNS rebinding. CORS allows only the Tauri origins, `http://tauri.localhost` on Windows and `tauri://localhost` on the others.

The bridge reads stdin and exits when the pipe closes, so no bridge outlives a crashed app.

## Setup

The window starts on setup and shows the same steps the console picker asks: the run mode, the provider, the sign-in, the model, and the effort.

`pickModel(config, io)` in `src/model/picker.ts` already asks through an `io` function. In the window, that function sends a picker question event and waits for `answer`. The page shows each question as one step of a form, with the saved choice selected.

The window adds what the console doesn't ask:

- **API key.** When a provider has no key, its step shows a key field. The key goes to `saveApiKey` and nowhere else.
- **ChatGPT sign-in.** The [sign-in](subscription-token.md) opens the browser as it does today, and the window shows that it waits for it.
- **Keep me signed in.** A checkbox at the sign-in, off by default. When it is off, the bridge keeps the plan tokens in memory only, and you sign in on each start of the bridge. The config file remembers the answer. The console still saves the tokens with no question.

## Runs

A run is one press of **Start**, from start to stop. When a run stops, the bridge stays open, still connected to the game.

**Start** builds a new turn signal for the chosen model, sets the run's spend to zero, and calls `SentientSystems_Resync()`.

The resync prints `AGENT_TURN` for the turn in progress, so the agent picks up where the last run left it, as a restart of the bridge does today. **Start** is the same button for a first start and a resume.

**Stop** ends the run as the [stop key](../agents/turn-loop/stopping.md) does. It aborts the model call, waits for the Lua command in progress, and sends no end turn. The tuner connection stays open. A spending limit, the turn count, or a plan's usage limit ends the run the same way.

**Quit** in the tray menu stops the run and then exits. Closing the window doesn't stop anything.

## Limits

The window and the console set the same limits through `setLimits` and `setTurns`: the turn count, and the four spending limits in `limits` in the [config file](settings.md).

- **Overrides.** A limit you set is an override held in memory. It never writes the config file. It lasts until the bridge exits, across runs, and the next start of the bridge reads the config file's values again.
- **Reset.** Each limit with an override is marked as set for this session, and **Use config value** removes the override.
- **Checks.** A value goes through the config file's own checks, so a bad value is refused with the same message the config file gets.
- **Spending limits.** The run limits count one run. A new limit applies from the next model call, so you can change it during a run.
- **Turn count.** It counts from where you are. Set to n, it stops the run after the agents end n more turns, counted from the turn in progress when you set it, or from **Start** when no run plays.

  Each **Start** counts again from the turn in progress. `--turns` sets it at start, and it counts from the first run.
- **Countdown.** The status view and the console's status line show the turns left, such as `3 of 10 turns left`.

## Status view

While a run plays, the window shows:

- the turn and the player whose turn it is,
- each agent action and its reason, from the `action` records in the [log](logs.md),
- the run's tokens and cost, from the `model_call` records, against the limits,
- the newest log lines, with warnings and errors marked.

The page keeps the newest 500 log lines. The log file keeps them all.

## Console

The console runs the same control layer, so it does what the window does. When the bridge starts in a terminal, it runs the picker and then shows a status line and the keys:

```
Sentient Systems   claude-opus-5-5   running   turn 42   3 of 10 turns left
Run spend: 41,200 tokens, $0.38 of $5.00

[s] Start   [x] Stop   [l] Limits   [q] Quit
```

- `s` starts or resumes a run,
- `x` stops the run and keeps the bridge open,
- `l` opens the **Limits** menu,
- `q` stops the run and exits.

The **Limits** menu is an `askMenu` with one row for each limit in [Limits](#limits), with its value, and **Back**:

```
Limits
> Stop after turns    10 (set for this session)
  Tokens per turn     no limit
  Tokens per run      2,000,000
  Cost per turn       no limit
  Cost per run        $5.00
  Back
```

Choosing a row asks for its value, with the unit and the current value, such as "Cost per run in US dollars, blank for no limit". A row with an override also offers **Use config value**. A bad value warns and asks again. Esc or **Back** goes back to the status line.

Ctrl+C keeps its meaning. One press stops the run and exits, and a second exits at once.

Without a terminal, or with `--turns`, the bridge starts a run at once and exits when the run stops, as it does today. Scripts and live tests depend on that exit.

## Look

The window uses the dark blue and gold of the spike in `docs/findings/tauri-window.md`, with system fonts and no frontend framework. It draws its own shapes and colors, not the game's art, which Firaxis's terms cover.

The webview starts with `--disable-gpu` in its browser arguments.

## Build and release

- The app builds with `cargo tauri build`, after `npm run build:exe` builds the bridge into `src-tauri/binaries/` under the sidecar's target name.
- Rust is pinned in `rust-toolchain.toml`. CI runs `cargo fmt --check` and `cargo clippy` in the lint job, and builds the app on `windows-latest`.
- The release uploads the app's NSIS installer beside the bare bridge executable. [distribution.md](../distribution.md) says what each one is for.

## Decisions

| Decision | Reason |
| --- | --- |
| A Tauri app shows the window | It uses the OS's own webview, so the app is 7.8 MB and runs no second browser. It builds installers for Windows, macOS, and Linux, and it has an updater and a tray. Electron ships its own Chromium and Node, so the game has less memory |
| The bridge runs as the app's sidecar, unchanged in TypeScript | All the bridge's logic and tests stay in one language. Rust only starts the bridge and handles the window, so it needs little code and few tests |
| The page talks to the bridge over localhost HTTP, not through Tauri's IPC | Each IPC call would need a Rust command that forwards it, so every new button would add Rust code. The console's control layer is already in the bridge |
| A random port, a token from stdout, and a `Host` check | The port never clashes with the game's or `mcpPort`. Only the app reads the bridge's stdout, so another program on the machine or a web page can't call the bridge |
| The bridge exits when its stdin closes | Tauri can't run cleanup code when the app is killed. The closed pipe still stops the bridge, as the [finding](../../findings/tauri-window.md#what-we-know-now) shows |
| Closing the window keeps the bridge and the app in the tray | Every WebView2 process exits, which gives the game back about 100 MB, and the run goes on. Quitting is a separate, explicit choice |
| One control layer for the window and the console | Two front ends that each drive the bridge drift apart. With one layer, a new setting reaches both, and the tests cover it once |
| The window answers the existing picker through its `io` function | The picker's steps and fallbacks already have tests. A second picker in the page would repeat them and drift |
| A run is one press of **Start**, and the run spending limits count one run | The bridge now stays open between runs, possibly for days. A limit for one start of the bridge would stop runs the user started much later |
| Limits set in the window or the console are overrides in memory, not saved to the config file | The config file stays the user's defaults, and an experiment in one session doesn't change the next. The window marks each override, so a lost override is no surprise |
| The turn count counts from the turn in progress | The user sets it while looking at the game, so "10 turns" means 10 more from there. A count from the first turn would stop at once on a resumed game |
| The window and the console show the turns left | A run that stops on its turn count looks like a failure unless the user saw it coming |
| Without a terminal or with `--turns`, a stopped run still exits the bridge | Live tests and scripts wait for the exit, and nobody is there to press **Start** |
| The webview starts with `--disable-gpu` | The page is static text, and the game needs the GPU. The flag cut the window's memory from about 165 MB to about 100 MB in the [finding](../../findings/tauri-window.md#results) |
| Plain HTML, CSS, and TypeScript, with no frontend framework | The page has a few screens and one event stream. A framework adds memory, a build step, and updates to keep up with |
| The installer and the bare executable both ship | Most users want the window. Headless runs, live tests, and `--mcp` need no window and no Rust |
