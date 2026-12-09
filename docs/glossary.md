# Glossary

The one name for each thing in this project, and what it means. Use these names in every doc, and add a row here before you introduce a new term. Each row links to the doc that explains the term.

| Term | Meaning | Details |
| --- | --- | --- |
| Action API | The core mod's Lua functions that wrap the game's request functions. A failed action returns a reason | [design/core/mod/actions/README.md](design/core/mod/actions/README.md) |
| Advisors mod | The feature mod that gives a human player read-only advisors, one per victory condition | [advisors.md](design/advisors.md) |
| Agent | An LLM that plays Civ VI as a full player in an **Agent** slot. It is not the native AI | [knowledge-files.md](design/knowledge-files.md#file-layout) |
| **Agent** slot | A player slot that an agent plays. The setup screen shows it as **Agent**. Which engine slot type holds it is open | [slot-type.md](design/agents/slot-type.md) |
| Agent loop | The bridge code that runs an agent's turn. It sends the model a prompt and passes the model's tool calls to the MCP server | [turn-loop/](design/agents/turn-loop/README.md) |
| Agent players mod | The feature mod that adds agents, the turn loop, spectator mode, the narrator panel, and messaging | [agents/](design/agents/README.md) |
| Bridge | The external TypeScript program that connects to the tuner, runs the agent loop, and stores agent memory. It ships as one executable, and it is part of core | [bridge.md](design/core/bridge.md) |
| Bridge session | One run of the bridge, from its launch to its exit. Its status is `launching`, `ready`, or `quitting`, apart from the run's phase | [control.md](design/core/bridge-window/control.md#session-and-game-link) |
| Bridge window | The Tauri app that shows the bridge in a window and starts the bridge as its sidecar | [bridge-window/](design/core/bridge-window/README.md) |
| Checkpoint ID | A UUID that a gameplay script writes into the save after each agent turn, so the bridge can restore the matching memory | [memory.md](design/memory.md#checkpoint-ids) |
| Control layer | The bridge code in `src/control/` that the bridge window and the console both call to set up, start, and stop runs | [control.md](design/core/bridge-window/control.md) |
| Core | The core mod and the bridge together. They are one package, `packages/core`, with one version. Core is the only code that talks to the game | [core/](design/core/README.md) |
| Core API | What core offers the feature mods. Feature mods reach the game only through it | [architecture.md](design/architecture.md#core-boundary) |
| Core mod | The in-game Lua and `.modinfo` in `packages/core/mod`. It does not include the bridge | [design/core/mod/](design/core/mod/README.md) |
| Cover card | The full-screen card that hides the map during agent turns when a human plays | [cover-and-spectator.md](design/agents/cover-and-spectator.md#cover-card) |
| Decision helper | Bridge code that reads the state and returns a ranked list of options for one kind of decision. It never acts | [helpers.md](design/decision-support/helpers.md) |
| Deep strategic review | A mode of the agent loop that uses a stronger model and compacts the journal | [knowledge-files.md](design/knowledge-files.md#file-layout) |
| Diplomacy session | A conversation between two players on the leader screen, under one session ID. It holds one or more statements, and it stays open until a player closes it | [ai-sessions.md](findings/actions/ai-sessions.md#what-a-session-holds) |
| End-turn check | The bridge's check for blockers and unused resources when the agent calls `end_turn`. Unused resources stop only the first call of a turn | [end-turn-check.md](design/decision-support/end-turn-check.md) |
| Feature mod | The agent players mod or the advisors mod. Each has its own version and a required core range | [versioning.md](design/versioning.md#packages) |
| Finding | A file in `findings/` that records what is true about the game or our tools, with a status of Confirmed or Unconfirmed | [rules/docs.md](rules/docs.md#findings) |
| First meeting | The diplomacy session an AI opens when it and the player meet. Its statements depend on who found whom and where | [first-meetings.md](findings/actions/first-meetings.md) |
| Exit line | The tagged line `GAME_EXIT <turn>` that the core mod prints when the player exits to the main menu | [design/core/mod/lines.md](design/core/mod/lines.md#exit-line) |
| FireTuner | The SDK's debug program, `FireTuner2.exe`. The FireTuner protocol is the wire protocol it uses | [tuner/protocol.md](findings/tuner/protocol.md) |
| Full-screen console | The console drawn on the terminal's whole screen, with a log pane that scrolls, a status bar, the key line at the bottom, and menus in a box | [full-screen-console.md](design/core/bridge-window/full-screen-console.md) |
| Game link | The bridge's link to the game's tuner, `connected` after the handshake and `disconnected` the rest of the time | [control.md](design/core/bridge-window/control.md#session-and-game-link) |
| Game review | The review after a game ends that finds turning points and blunders from the metrics lines and decision records, and writes lessons for you to review | [game-review.md](design/decision-support/game-review.md) |
| Gate | The test at the end of a phase. It must pass before the next phase starts | [roadmap/](roadmap/README.md) |
| Knowledge files | The concept guides, civ notes, opening books, personalities, and sweat level files that teach agents the game | [knowledge-files.md](design/knowledge-files.md) |
| Line console | The console that prints the log lines and the status lines one after another, and asks the menus in place. The fallback for the full-screen console | [console.md](design/core/bridge-window/console.md) |
| Load signal | The tagged lines the core mod prints during a load: `LOAD_READY` when the loading screen shows its button, and `GAME_READY <turn>` after the click | [design/core/mod/lines.md](design/core/mod/lines.md#load-signal) |
| Log record | One entry in the bridge's log: the time, the level, a fixed event name, a message, and any fields. A log file holds one record on each line, as JSON | [logs.md](design/core/logs.md) |
| Lua state | One Lua environment in the running game, such as `InGame` or `GameCore_Tuner`. The tuner lists the states and runs Lua in one of them. Use "context" only for the `.modinfo` `Context` attribute | [lua/contexts.md](findings/lua/contexts.md) |
| Map quiz | An automatic test that asks each model tier questions about saved maps, with answers that code computed, to pick the map format | [map-format.md](design/decision-support/map-format.md#map-quiz) |
| Marker wrapper | The Lua the tuner client puts around each command. It prints `@@ss:begin:<id>` and `@@ss:end:<id>:<result>`, so the bridge knows which output belongs to which command | [tuner/commands.md](findings/tuner/commands.md#probe-results) |
| Metrics line | One line of numbers, such as score, yields, and victory progress, that the bridge writes for each player at the start of each agent turn | [metrics-line.md](design/evaluation/metrics-line.md) |
| Model tier | A level of model, light, standard, or strong, that model routing picks for a model turn. Each tier is a model the user picks | [model-routing.md](design/decision-support/model-routing.md#tiers) |
| MVP | The minimum viable product: one agent finishes a full single-player game against the native AI. It is phase 2 | [phase-2/](roadmap/phase-2/README.md) |
| Native AI | The game's built-in computer players | [slot-type.md](design/agents/slot-type.md) |
| Opening book | A tree of plans for the first turns of a game. The agent picks an opening that fits its personality and start, and the opening branches as it learns more | [opening-books.md](design/decision-support/opening-books.md) |
| Personality | A file that sets an agent's priorities, behavior rules, and narrator voice | [knowledge-files.md](design/knowledge-files.md#layers) |
| Phase | One stage of the roadmap, with one gate, in `roadmap/phase-N/`. Write "phase 0" in lowercase in running text | [roadmap/](roadmap/README.md) |
| Region summary | One line of counts for a part of the map, such as the land around a city. A candidate map format | [map-format.md](design/decision-support/map-format.md#candidate-formats) |
| Relative measure | One of the agent's numbers compared with the other players' numbers on the same turn, such as its rank or its ratio to the leader | [measures.md](design/evaluation/measures.md#relative-measures) |
| Request function | A game function, such as `UnitManager.RequestOperation`, that asks the engine to do an action. The engine checks that the action is legal | [game-api.md](findings/game-api.md) |
| Run mode | How agents reach a model: an API key, a subscription token, or a provider's agent SDK, and later a provider's CLI. The picker asks for it first | [run-modes.md](design/core/run-modes.md) |
| Scenario test | A test that loads a save at one hard moment, lets the agent play a few turns, and checks the outcome with code | [testing.md](design/testing.md#scenario-tests) |
| Sidecar | A program that a Tauri app bundles and starts as a child process. The bridge window starts the bridge as one | [bridge-window/](design/core/bridge-window/README.md#parts) |
| Significance score | The bridge's score for how much a model turn matters, from its wake triggers, the decisions waiting, and the scoreboard. It sets the model tier | [model-routing.md](design/decision-support/model-routing.md#significance-score) |
| Single executable application (SEA) | Node's way to build one executable that holds the Node runtime and a bundled program. The bridge ships as one | [build-tooling.md](findings/build-tooling.md) |
| Skill measure | The measures of how strong the agent's play is against the other living major players, apart from the sweat level targets | [skill-measure.md](design/evaluation/skill-measure.md) |
| Spectator mode | A game setup option for agent-only games that lets you watch agents play | [cover-and-spectator.md](design/agents/cover-and-spectator.md#spectator-mode) |
| Spending limit | A cap in the config file on what model calls cost in one agent turn or one run of the bridge. A run is one start of the bridge | [turn-loop/stopping.md](design/agents/turn-loop/stopping.md) |
| Standing order | A multi-turn plan, such as a build list or a unit goal, that plain code in the bridge carries out each turn until it finishes or the agent cancels it | [standing-orders.md](design/decision-support/standing-orders.md#orders) |
| State diff | The changes since the agent's last model turn, which the bridge sends in place of the full state | [standing-orders.md](design/decision-support/standing-orders.md#state-diff) |
| Step | One unit of work in a phase, in its own file `NN-short-name.md` | [rules/docs.md](rules/docs.md#roadmap) |
| Sweat level | How hard an agent pushes toward victory: no sweat, balanced, or super sweat | [sweat-level.md](design/agents/sweat-level.md) |
| Target band | The range of relative measures that counts as on target for one sweat level | [measures.md](design/evaluation/measures.md#targets) |
| Tuner | The debug server inside the game. FireTuner and the bridge connect to it over TCP | [tuner/setup.md](findings/tuner/setup.md) |
| Turn signal | The tagged line that the core mod prints when a human player's turn starts, such as `[SENTIENTSYSTEMS] AGENT_TURN 0 54` | [architecture.md](design/architecture.md#turn-signal) |
| Turning point | A window of turns where the agent fell behind the other players, found by the game review | [game-review.md](design/decision-support/game-review.md#steps) |
| Wake trigger | An event that makes the bridge run the model on an agent turn, such as a war declaration or a failed order step. With no wake trigger, standing orders play the turn | [standing-orders.md](design/decision-support/standing-orders.md#wake-triggers) |
| Windows Sandbox | A clean, throwaway copy of Windows built into Windows 10 and 11 Pro, Enterprise, and Education. It tests the executable on a machine with no Node | [build-tooling.md](findings/build-tooling.md#method) |
