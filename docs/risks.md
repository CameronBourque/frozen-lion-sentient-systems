# Risks

What could go wrong, what it would cost, and the fallback. Open questions that a test can answer live in [findings/](findings/README.md), and the rows below link to them. See [rules/docs.md](rules/docs.md#risks).

- **The FireTuner protocol is undocumented, slow, or unstable.** Impact: The whole bridge depends on it. Fallback or mitigation: Proven in single player in [phase 0](roadmap/phase-0/README.md).

  The bridge lists cities, moves a unit, and gets the turn signal within about a second, and the released executable passes the same checks.

  In [phase 1](roadmap/phase-1/README.md), Claude Code played 10 turns through it with no `ERROR` lines. Once, the game stopped listening on 4318 after a long session, so that question stays open.

  If the tuner fails later, a hook DLL, found through reverse engineering, adds a native socket. Tracked in: [tuner/protocol.md](findings/tuner/protocol.md#results), [game-api.md](findings/game-api.md#results), [build-tooling.md](findings/build-tooling.md#results).
- **The bridge's state list goes stale while the tuner stays connected.** Impact: After a quit to the main menu, the socket stays open and `InGame` is gone. A later load may move states to new indexes.

  Commands then fail or run in the wrong state. Fallback or mitigation: The core mod's `GAME_READY` line drops the bridge's state list after each load, so the next command lists the states again.

  Each command checks its state with `ContextPtr:GetID()`. On `ERR:Invalid Lua State`, the bridge lists the states again. Tracked in: [lua/state-list.md](findings/lua/state-list.md#state-list-over-a-session).
- **The tuner closes in hotseat.** Impact: Agents can't act in a hotseat game, so you can't play alongside agents. Fallback or mitigation: Phase 0 and the MVP stay single player. A game hosted with `SERVER_TYPE_STEAM` keeps the tuner open, as [tuner/multiplayer.md](findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans) shows.

  So does a single-player game with [more human seats](findings/tuner/local-human-seats.md).

  A later test puts an agent in a computer slot with the native AI held back. See [slot-type.md](design/agents/slot-type.md#computer-slot-test). Backups: live reload of a UI Lua file for input with `Lua.log` for output, then a hook DLL. Tracked in: [tuner/multiplayer.md](findings/tuner/multiplayer.md#hotseat).
- **Switching the human player stalls late games.** Impact: An agent in a computer slot needs a switch at each of its turns. Late in a game, each switch paused the game for 3 to 6 s, and some stalled it for 9 to 21 minutes. The stalls' cause isn't known.

  The [pause](findings/lua/computer-slots/switch-pause.md) is the Barbarian Clans mode's banner script. Agents in human seats need the switches too. Scripted rounds of a hosted and a local game paused about 14 s for two agents and 23 s for four, with no stall. All three local games with the panels override crashed or froze.

  Fallback or mitigation: Keep your panels without the override, and skip that script's color calls at a switch. Otherwise games with you and agents use hotseat and its backups above. Tracked in: [stall-cause.md](findings/lua/computer-slots/stall-cause.md), [late-turn-ends.md](findings/tuner/late-turn-ends.md#what-we-know-now).
- **The tuner closes in online games.** Impact: Advisors can't read your state through the tuner in a LAN or Internet game. Fallback or mitigation: Advisors start in single player.

  The core mod still runs online and its prints reach `Lua.log`, so a read-only channel through the log may work. See [advisors.md](design/advisors.md#open-questions). Backup: a hook DLL. Tracked in: [tuner/multiplayer.md](findings/tuner/multiplayer.md#online).
- **A DLL of our own breaks.** Impact: A game update can move the functions it hooks, a bug in it can crash the game, and another mod that replaces the gameplay DLL can take its place. Without it, an AI's deal to an agent [stops a local game's round](findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play) for good.

  Fallback or mitigation: It checks each function's bytes in the game's file, and hooks nothing when they differ. It adds its hooks after another mod's, because [a hook on top of ours can stop the round](findings/dll/other-mods.md#hooks-on-the-same-functions).

  It [loads the DLL](findings/dll/chaining.md) that another mod named before ours. Under Civ6DllLoader, [our hooks run as a plugin](findings/dll/loader-plugin.md), unless another plugin hooks one of our functions first.

  The core mod [can read](findings/dll/status.md) whether our hooks are on, and which mod's DLL the game was told to load. Tracked in: [dll/status.md](findings/dll/status.md#questions), [dll/other-mods.md](findings/dll/other-mods.md#questions).
- **Someone else joins your hosted game.** Impact: They may take an agent's seat or an AI's. `PRIVATE_GAME` doesn't hide the game on your own network, and no one who owns Civ VI has looked for it from another network or tried to join it.

  Fallback or mitigation: A [local game](findings/tuner/local-human-seats.md) starts no game server. Tracked in: [hosted-game-search.md](findings/tuner/hosted-game-search.md#questions).
- **A hosted game needs a connection to start.** Impact: With Steam in offline mode, or the 2K account signed out, you can't start one. A game that is already running goes on when the network drops.

  Fallback or mitigation: A [local game](findings/tuner/local-human-seats.md) starts with neither. Tracked in: [offline-hosting.md](findings/tuner/offline-hosting.md#what-we-know-now).
- **Game state is large.** Impact: Too much state makes turns slow and expensive. In the MVP gate run the state grew from 13,835 bytes on turn 1 to about 177,000 once the map was revealed, and the tiles were half of it.

  Each byte costs about 0.4 tokens, and each model call sends the turn's state again, so the tokens per turn grew from 248,000 to over 1,000,000.

  Fallback or mitigation: Trim the state, and order it for the cache. Tiles as rows cut the state by a third on turn 103. Facts go through `read_civilopedia`. Tracked in: [testing.md](design/testing.md#state-size), [prompt.md](design/agents/prompt.md#across-turns), [mvp-gate/](findings/agent-runs/mvp-gate/README.md#pauses).
- **Agent turns may run one after another.** Impact: Several agents can make you wait minutes between your turns. Fallback or mitigation: Handle trivial actions in plain code, run fewer deep reviews, and use smaller models where tests allow. Tracked in: [turn-loop/](design/agents/turn-loop/README.md).
- **No sweat is hard to steer.** Impact: Models default to reasonable play. Fallback or mitigation: Tune from logs, decision records, and playtests. Tracked in: [sweat-level.md](design/agents/sweat-level.md).
- **Some map-reveal mods change game data.** Impact: A reveal could leak information to an agent. Fallback or mitigation: Pick a rendering-only reveal and test it. Tracked in: [cover-and-spectator.md](design/agents/cover-and-spectator.md#map-reveal), [phase 6](roadmap/phase-6/README.md).
- **The game property API may not be writable from the needed Lua state.** Impact: Checkpoint IDs depend on it. Fallback or mitigation: None yet. Tracked in: [game-api.md](findings/game-api.md#game-properties-for-checkpoint-ids), question 1.
- **UI Lua may not be able to dismiss the hotseat pass screen.** Impact: If games with you and agents use hotseat, agent turns must start without a click. Fallback or mitigation: None yet. Tracked in: [game-api.md](findings/game-api.md#questions), question 2.
- **The bridge window takes memory beside the game.** Impact: With a game loaded, the window, its WebView2 processes, and the bridge took 207.3 MB private on 2026-12-19, and WebView2 was 100.4 MB of it. A player with little free memory may see the game slow.

  The game held its 60 fps cap in every state, but a cost that leaves it above the cap doesn't show. Fallback or mitigation: Closing the window to the tray ends every WebView2 process, which left 107.1 MB, almost all of it the bridge. The full-screen console runs with no WebView2.

  Tracked in: [with-the-game.md](findings/tauri-window/with-the-game.md#what-we-know-now), [window.md](findings/tauri-window/window.md), question 1.
- **macOS and Linux builds are untested.** Impact: They decide which platforms ship.

  Fallback or mitigation: Ship Windows only until each platform passes the phase 0 gate on a real machine. macOS also needs signing and notarization, or Gatekeeper blocks the download. Tracked in: [distribution.md](design/distribution.md), [tuner/setup.md](findings/tuner/setup.md), question 1, [tech-debt/macos-linux-releases.md](tech-debt/macos-linux-releases.md).
- **Antivirus tools flag the unsigned executable.** Impact: The bridge executable and the installer ship unsigned. Microsoft Edge flags the installer's download and offers **Delete** first. SmartScreen then blocks it with "Unknown publisher", and **Run anyway** shows only after **More info**.

  A nontechnical user may stop at either warning. Fallback or mitigation: Sign the code before [phase 6](roadmap/phase-6/README.md), whose gate has a nontechnical user install the app. Tracked in: [build-tooling.md](findings/build-tooling.md#what-we-know-now), [installer.md](findings/tauri-window/installer.md#what-we-know-now).
- **The Civilopedia's text is written for human players.** Impact: It leans on context a player brings, such as the screens, the icons, and play experience, so an agent may misread a rule or miss a number that only the screen shows.

  Fallback or mitigation: The lookup gives the row's stats beside the text. Concept guides fill the gaps that the phase 2 games show. Tracked in: [knowledge-files.md](design/knowledge-files.md#layers), [findings/civilopedia.md](findings/civilopedia.md#titles-and-text).
- **Some modded civs have thin Civilopedia text.** Impact: Generated notes for those civs are weaker. Fallback or mitigation: Overrides, and better Civilopedia entries from mod authors. Tracked in: [knowledge-files.md](design/knowledge-files.md#civ-notes).
- **Plan sign-in depends on each provider's terms.** Impact: A provider can change or end plan access for apps like the bridge, and Anthropic hasn't approved Claude plan login.

  xAI publishes no way for an app it hasn't announced to use its plan sign-in. Fallback or mitigation: API keys work for every provider.

  The Claude agent SDK mode stays behind a flag until Anthropic approves. xAI's plan sign-in gets a step only once xAI answers. Tracked in: [plan-access/anthropic.md](findings/plan-access/anthropic.md), [plan-access/xai.md](findings/plan-access/xai.md), [run-modes/anthropic-agent-sdk-runner.md](design/core/run-modes/anthropic-agent-sdk-runner.md).
- **The Agent SDK's Claude Code binary is large.** Impact: The SDK installs a native binary of about 385 MB on Windows, too big to embed in the bridge executable.

  Fallback or mitigation: Point `pathToClaudeCodeExecutable` at the user's installed Claude Code, or ship the binary beside the executable. Decide before the Agent SDK mode ships. Tracked in: [run-modes/anthropic-agent-sdk-runner.md](design/core/run-modes/anthropic-agent-sdk-runner.md).
- **Cost per game.** Impact: Users pay their own API bills. The MVP gate run spent 118,716,137 tokens over 199 turns, about 597,000 a turn with 87% read from the cache.

  On a ChatGPT Plus plan that cost nothing, but 5 of its 6 starts ended at the plan's usage limits, and the game used more than a week's usage. An API price per game needs a run with an API key.

  Fallback or mitigation: Publish the measured costs. Spending limits per turn and per run stop the agent, as [turn-loop/stopping.md](design/agents/turn-loop/stopping.md) describes. Trimming the state cuts the tokens per turn. Tracked in: [distribution.md](design/distribution.md#decisions), [mvp-gate/](findings/agent-runs/mvp-gate/README.md#the-game).
