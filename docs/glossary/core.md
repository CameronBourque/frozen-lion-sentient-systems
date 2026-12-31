# Core and bridge terms

The names for the core mod, the bridge, the tuner, and the bridge window. Part of the [glossary](README.md).

| Term | Meaning | Details |
| --- | --- | --- |
| Action API | The core mod's Lua functions that wrap the game's request functions. A failed action returns a reason | [design/core/mod/actions/README.md](../design/core/mod/actions/README.md) |
| Applied setup | The model with its price, the run mode, and the runner that the next start plays. The control layer holds it apart from the config file's model | [control/setup.md](../design/core/bridge-window/control/setup.md#applied-setup) |
| Bridge | The external TypeScript program that connects to the tuner, runs the agent loop, and stores agent memory. It ships as one executable, and it is part of core | [bridge/](../design/core/bridge/README.md) |
| Bridge session | One run of the bridge, from its launch to its exit. Its status is `launching`, `ready`, or `quitting`, apart from the run's phase | [control/session.md](../design/core/bridge-window/control/session.md) |
| Bridge window | The Tauri app that shows the bridge in a window and starts the bridge as its sidecar | [bridge-window/](../design/core/bridge-window/README.md) |
| Built-in agent | The agent that the bridge runs itself, with the applied setup's model. One of the two connections | [control/session.md](../design/core/bridge-window/control/session.md#connection) |
| Connection | Who plays the turns: the built-in agent, or an MCP client that the user prompts. It is none while the bridge's **Main menu** asks | [control/session.md](../design/core/bridge-window/control/session.md#connection) |
| Connection help | The console's screen that shows the MCP configuration to paste into an MCP client. The window's frame for it is **MCP connection help** | [console/mcp-screens.md](../design/core/bridge-window/console/mcp-screens.md#connection-help-screen) |
| Control layer | The bridge code in `src/control/` that the bridge window and the console both call to set up, start, and stop runs | [control/README.md](../design/core/bridge-window/control/README.md) |
| Core | The core mod and the bridge together. They are one package, `packages/core`, with one version. A model reads the game and acts in it only through core | [core/](../design/core/README.md) |
| Core API | What core offers the feature mods: game state, actions, turn events, the player list, and held requests | [architecture/README.md](../design/architecture/README.md#core-boundary) |
| Core mod | The in-game Lua and `.modinfo` in `packages/core/mod`. It does not include the bridge | [design/core/mod/](../design/core/mod/README.md) |
| Data folder | The installed bridge window's own folder in the user's profile, from Tauri's `app_data_dir`. The installed bridge keeps its config file, logs, cache, memory, and sign-in there, apart from the install folder | [bridge-window/](../design/core/bridge-window/README.md#parts) |
| Exit line | The tagged line `GAME_EXIT <turn>` that the core mod prints when the player exits to the main menu | [design/core/mod/lines/load-and-end.md](../design/core/mod/lines/load-and-end.md#exit-line) |
| Feed | The current game's newest log records that the bridge window shows, in three lists: the agent actions, its notes, and the other records. A game's load empties it | [page/feed/](../design/core/bridge-window/page/feed/README.md) |
| FireTuner | The SDK's debug program, `FireTuner2.exe`. The FireTuner protocol is the wire protocol it uses | [tuner/protocol.md](../findings/tuner/protocol.md) |
| Full-screen console | The console drawn on the terminal's whole screen, with a header at the top, a pane of the feed's lists or a menu, and a footer of keys at the bottom | [console/full-screen/](../design/core/bridge-window/console/full-screen/README.md) |
| Game link | The bridge's link to the game's tuner, `connected` after the handshake and `disconnected` the rest of the time | [control/session.md](../design/core/bridge-window/control/session.md) |
| Line console | The console that prints the log lines and the status lines one after another, and asks the menus in place. The fallback for the full-screen console | [console.md](../design/core/bridge-window/console/README.md) |
| Load signal | The tagged lines the core mod prints during a load: `LOAD_READY <start>` when the loading screen shows its button, with `new` or `saved`, and `GAME_READY <turn>` after the click | [design/core/mod/lines/load-and-end.md](../design/core/mod/lines/load-and-end.md#load-signal) |
| Log record | One entry in the bridge's log: the time, the level, a fixed event name, a message, and any fields. A log file holds one record on each line, as JSON | [logs.md](../design/core/bridge/logs.md) |
| Lua state | One Lua environment in the running game, such as `InGame` or `GameCore_Tuner`. The tuner lists the states and runs Lua in one of them. Use "context" only for the `.modinfo` `Context` attribute | [lua/contexts.md](../findings/lua/contexts.md) |
| Main menu | The bridge's first screen, in the window and the console, where the user chooses the connection. Not the game's main menu | [control/session.md](../design/core/bridge-window/control/session.md#connection) |
| Marker wrapper | The Lua the tuner client puts around each command. It prints `@@ss:begin:<id>` and `@@ss:end:<id>:<result>`, so the bridge knows which output belongs to which command | [tuner/commands.md](../findings/tuner/commands.md#probe-results) |
| MCP server | The bridge's MCP tools, served over local HTTP while the connection is MCP, for an MCP client that the user runs, such as Claude Code. Always the one the user connects to | [mcp-server/](../design/core/mcp-server/README.md) |
| Record cursor | Where a log record's line starts: its log file's name and the byte offset of the line. A record that no log file holds has none | [page/feed/pages.md](../design/core/bridge-window/page/feed/pages.md#cursors) |
| Request function | A game function, such as `UnitManager.RequestOperation`, that asks the engine to do an action. The engine checks that the action is legal | [game-api.md](../findings/game-api.md) |
| Run mode | How agents reach a model: an API key, a subscription token, or a provider's agent SDK, and later a provider's CLI. The picker asks for it first | [run-modes/](../design/core/run-modes/README.md) |
| Session store | The control layer's one copy of the session's state. Each change goes through it, and it sends the status | [control/session-store.md](../design/core/bridge-window/control/session-store.md) |
| Sidecar | A program that a Tauri app bundles and starts as a child process. The bridge window starts the bridge as one | [bridge-window/](../design/core/bridge-window/README.md#parts) |
| SDK MCP server | The short-lived MCP server that the Agent SDK runner starts for each turn, hidden from the user. Always named with the SDK prefix | [run-modes/anthropic-agent-sdk-runner.md](../design/core/run-modes/anthropic-agent-sdk-runner.md) |
| Single executable application (SEA) | Node's way to build one executable that holds the Node runtime and a bundled program. The bridge ships as one | [build-tooling.md](../findings/build-tooling.md) |
| Status summary | The parts of the status that every front end shows: the agents, the phase, the turn, and the count toward each session limit. Each front end lays them out its own way | [control/status-summary.md](../design/core/bridge-window/control/status-summary.md) |
| Tuner | The debug server inside the game. FireTuner and the bridge connect to it over TCP | [tuner/setup.md](../findings/tuner/setup.md) |
| Turn signal | The tagged line that the core mod prints when an agent player's turn starts, such as `[SENTIENTSYSTEMS] AGENT_TURN 0 54` | [architecture/README.md](../design/architecture/README.md#turn-signal) |
| Windows Sandbox | A clean, throwaway copy of Windows built into Windows 10 and 11 Pro, Enterprise, and Education. It tests the executable on a machine with no Node | [build-tooling.md](../findings/build-tooling.md#method) |
