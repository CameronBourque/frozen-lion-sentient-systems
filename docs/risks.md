# Risks

What could go wrong, what it would cost, and the fallback. Open questions that a test can answer live in [findings/](findings/README.md), and the rows below link to them. See [rules/docs.md](rules/docs.md#risks).

- **The FireTuner protocol is undocumented, slow, or unstable.** Impact: The whole bridge depends on it. Fallback or mitigation: An agent played [199 turns](findings/agent-runs/mvp-gate/README.md) through it. Once, the game stopped listening on 4318 after a long session.

  If the tuner fails later, a hook DLL, found through reverse engineering, adds a native socket. Tracked in: [tuner/protocol.md](findings/tuner/protocol.md#results), [game-api.md](findings/game-api.md#results), [build-tooling.md](findings/build-tooling.md#results).
- **The bridge's state list goes stale while the tuner stays connected.** Impact: After a quit to the main menu, the socket stays open and `InGame` is gone. A later load may move states to new indexes.

  Commands then fail or run in the wrong state. Fallback or mitigation: The core mod's `GAME_READY` line drops the bridge's state list after each load, so the next command lists the states again.

  Each command checks its state with `ContextPtr:GetID()`. On `ERR:Invalid Lua State`, the bridge lists the states again. Tracked in: [lua/state-list.md](findings/lua/state-list.md#state-list-over-a-session).
- **Switching the human player pauses late games.** Impact: Each agent's turn end needs a switch to its seat. Scripted late rounds paused 14 s for two agents and 23 s for four, in a hosted and in a local game. All three local games with the panels override crashed or froze.

  Fallback or mitigation: Leave out the override, and [skip one script's color calls](findings/lua/computer-slots/switch-pause.md) at a switch, which cut 14 s to 8 s. Tracked in: [stall-cause.md](findings/lua/computer-slots/stall-cause.md#questions), [late-turn-ends.md](findings/tuner/late-turn-ends.md#questions).
- **The tuner closes in online games.** Impact: In a game hosted from the game's own Internet screen, agents can't act, and advisors can't read your state.

  Fallback or mitigation: Agents play in **Local** games, and advisors start in single player. A game that the mod hosts [keeps the tuner open](findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans), but no person on another computer has joined one.

  Backups: `Lua.log` as a [read-only channel](design/advisors.md#open-questions) for advisors, then a hook DLL. Tracked in: [tuner/multiplayer.md](findings/tuner/multiplayer.md#online).
- **A DLL of our own breaks.** Impact: A game update can move the functions it hooks, a bug in it can crash the game, and another mod that replaces the gameplay DLL can take its place. Without it, an AI's deal to an agent [stops a local game's round](findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play) for good.

  Fallback or mitigation: Only the backup kind of [**Local** game](design/agents/slot-type/game-modes.md#local) needs the DLL. It checks each function's bytes in the game's file, and hooks nothing when they differ. It adds its hooks after another mod's, because [a hook on top of ours can stop the round](findings/dll/other-mods.md#hooks-on-the-same-functions).

  It [loads the DLL](findings/dll/chaining.md) that another mod named before ours. Under Civ6DllLoader, [our hooks run as a plugin](findings/dll/loader-plugin.md), unless another plugin hooks one of our functions first.

  The agent players mod [can read](findings/dll/status.md) whether our hooks are on, and which mod's DLL the game was told to load. Tracked in: [dll/status.md](findings/dll/status.md#questions), [dll/other-mods.md](findings/dll/other-mods.md#questions).
- **Someone else joins your hosted game.** Impact: They may take an agent's seat or an AI's. `PRIVATE_GAME` doesn't hide the game on your own network, and no one who owns Civ VI has looked for it from another network or tried to join it.

  Fallback or mitigation: A [local game](findings/tuner/local-human-seats.md) starts no game server. Tracked in: [hosted-game-search.md](findings/tuner/hosted-game-search.md#questions).
- **Neither kind of Local game can start.** Impact: A hosted game needs Steam online and the 2K account signed in, and a local game needs our DLL. With neither, you can't play beside agents.

  Fallback or mitigation: A message says what is missing. A hosted game that is running goes on when the network drops. Tracked in: [offline-hosting.md](findings/tuner/offline-hosting.md#what-we-know-now), [dll/status.md](findings/dll/status.md#questions).
- **The local game is tested less than the hosted one.** Impact: No real agent has played simultaneous turns in it. The turn style's data hasn't run through a World Congress there, or beside DeDesync and Civ6 Performance (Full).

  Fallback or mitigation: One at a time needs no data. Tracked in: [turn-style-data.md](findings/tuner/turn-style-data.md#questions).
- **A second person sees the first one's screen.** Impact: Nothing covers the change between two people on one computer. No second person has played from the keyboard.

  Fallback or mitigation: A card between two people, like the [cover card](design/agents/cover-and-spectator.md#cover-card). Tracked in: [turn-styles.md](findings/tuner/turn-styles.md#questions).
- **The player's autosaves stay off.** Impact: The agent players mod turns them off in its own games. If the game crashes after a save of the options, they stay off.

  Fallback or mitigation: The next ordinary game with that mod on turns them back on. Tracked in: [autosaves.md](findings/tuner/autosaves.md#a-switch-for-the-mods-games-only).
- **Game state is large.** Impact: Too much state makes turns slow and expensive. In the MVP gate run the state grew from 13,835 bytes on turn 1 to about 177,000 once the map was revealed, and the tiles were half of it.

  Each byte costs about 0.4 tokens, and each model call sends the turn's state again, so the tokens per turn grew from 248,000 to over 1,000,000.

  Fallback or mitigation: Trim the state, and order it for the cache. Tiles as rows cut the state by a third on turn 103. Facts go through `read_civilopedia`. Tracked in: [testing.md](design/testing.md#state-size), [prompt.md](design/agents/prompt.md#across-turns), [mvp-gate/](findings/agent-runs/mvp-gate/README.md#pauses).
- **You wait for the agents.** Impact: One at a time, you wait for every agent's turn, about 18 s for two agents early in a game. No late game with real agents was timed.

  Fallback or mitigation: Simultaneous turns, the default, let agents think during your turn. Handle trivial actions in plain code, run fewer deep reviews, and use smaller models where tests allow. Tracked in: [beside-you.md](findings/agent-runs/beside-you.md#questions), [turn-loop/](design/agents/turn-loop/README.md).
- **No sweat is hard to steer.** Impact: Models default to reasonable play. Fallback or mitigation: Tune from logs, decision records, and playtests. Tracked in: [sweat-level.md](design/agents/sweat-level.md).
- **Some map-reveal mods change game data.** Impact: A reveal could leak information to an agent. Fallback or mitigation: Pick a rendering-only reveal and test it. Tracked in: [cover-and-spectator.md](design/agents/cover-and-spectator.md#map-reveal), [phase 5](roadmap/phase-5/README.md).
- **The game property API may not be writable from the needed Lua state.** Impact: Checkpoint IDs depend on it. Fallback or mitigation: A player property. Tracked in: [game-api.md](findings/game-api.md#game-properties-for-checkpoint-ids), question 1.
- **The bridge window takes memory beside the game.** Impact: With a game loaded, the window, its WebView2 processes, and the bridge took 207.3 MB private on 2026-12-19, and WebView2 was 100.4 MB of it. A player with little free memory may see the game slow.

  The game held its 60 fps cap in every state, but a cost that leaves it above the cap doesn't show. Fallback or mitigation: Closing the window to the tray ends every WebView2 process, which left 107.1 MB, almost all of it the bridge. The full-screen console runs with no WebView2.

  Tracked in: [with-the-game.md](findings/tauri-window/with-the-game.md#what-we-know-now), [window.md](findings/tauri-window/window.md), question 1.
- **macOS and Linux builds are untested.** Impact: They decide which platforms ship.

  Fallback or mitigation: Ship Windows only until each platform passes the phase 0 gate on a real machine. macOS also needs signing and notarization, or Gatekeeper blocks the download. Tracked in: [distribution.md](design/distribution.md), [tuner/setup.md](findings/tuner/setup.md), question 1, [tech-debt/macos-linux-releases.md](tech-debt/macos-linux-releases.md).
- **Antivirus tools flag the unsigned executable.** Impact: The bridge executable and the installer ship unsigned. Microsoft Edge flags the installer's download and offers **Delete** first. SmartScreen then blocks it with "Unknown publisher", and **Run anyway** shows only after **More info**.

  A nontechnical user may stop at either warning. Fallback or mitigation: Sign the code before [phase 5](roadmap/phase-5/README.md), whose gate has a nontechnical user install the app. Tracked in: [build-tooling.md](findings/build-tooling.md#what-we-know-now), [installer.md](findings/tauri-window/installer.md#what-we-know-now).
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
