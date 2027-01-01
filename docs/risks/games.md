# Game risks

What could stop, slow, or expose a game that you play beside agents. See the [risks index](README.md).

- **Switching the human player pauses late games.** Impact: Each agent's turn end needs a switch to its seat. Scripted late rounds paused 14 s for two agents and 23 s for four, in a hosted and in a local game. All four late games with the panels override in every state crashed or froze.

  Fallback or mitigation: The agent players mod keeps the override out of the notification panel, and 45 late rounds in three games then passed. It also [skips one script's color calls](../findings/lua/computer-slots/switch-pause.md) at a switch, which cut 14 s to 8 s in a test. Tracked in: [stall-cause.md](../findings/lua/computer-slots/stall-cause.md#questions), [late-turn-ends.md](../findings/tuner/turns/late-turn-ends.md#questions).
- **You wait for the agents.** Impact: One at a time, you wait for every agent's turn, about 18 s for two agents early in a game. No late game with real agents was timed.

  Fallback or mitigation: Simultaneous turns, the default, let agents think during your turn. Handle trivial actions in plain code, run fewer deep reviews, and use smaller models where tests allow. Tracked in: [beside-you.md](../findings/agent-runs/beside-you.md#questions), [turn-loop/](../design/agents/turn-loop/README.md).
- **A DLL of our own breaks.** Impact: A game update can move the functions it hooks, a bug in it can crash the game, and another mod that replaces the gameplay DLL can take its place. Without [the local game DLL](../design/agents/dll/hooks.md#local-game-dll), an AI's deal to an agent [stops a local game's round](../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play) for good.

  Fallback or mitigation: Only the backup kind of [**Local** game](../design/agents/slot-type/game-modes.md#local) needs that DLL, and no other game loads it. Without the hooks of [the diplomacy DLL](../design/agents/dll/hooks.md#diplomacy-dll), an agent's denouncements wait for its switch.

  Each DLL checks its functions' bytes in the game's file, and hooks nothing when they differ. Both add their hooks after another mod's, because [a hook on top of ours can stop the round](../findings/dll/other-mods.md#hooks-on-the-same-functions).

  The diplomacy DLL [loads the DLL](../findings/dll/chaining.md) that another mod named before ours. When another mod's gameplay plugin for Civ6DllLoader is on, [neither of our DLLs loads](../design/agents/dll/loading.md#beside-civ6dllloader). A hosted game still works then.

  The agent players mod [can read](../findings/dll/status.md) whether our hooks are on, and which mod's DLL the game was told to load. Tracked in: [dll/status.md](../findings/dll/status.md#questions), [dll/other-mods.md](../findings/dll/other-mods.md#questions).
- **Neither kind of Local game can start.** Impact: A hosted game needs Steam online and the 2K account signed in, and a local game needs the local game DLL. With neither, you can't play beside agents.

  Fallback or mitigation: A message says what is missing. A hosted game that is running goes on when the network drops. Tracked in: [offline-hosting.md](../findings/tuner/offline-hosting.md#what-we-know-now), [dll/status.md](../findings/dll/status.md#questions).
- **The local game is tested less than the hosted one.** Impact: No real agent has played simultaneous turns in it. The turn style's data hasn't run through a World Congress there, or beside DeDesync.

  Fallback or mitigation: One at a time needs no data. Tracked in: [turn-style-data.md](../findings/tuner/turns/turn-style-data.md#questions).
- **Someone else joins your hosted game.** Impact: They may take an agent's seat or an AI's. `PRIVATE_GAME` doesn't hide the game on your own network, and no one who owns Civ VI has looked for it from another network or tried to join it.

  Fallback or mitigation: A [local game](../findings/tuner/local-human-seats.md) starts no game server. Tracked in: [hosted-game-search.md](../findings/tuner/hosted-game-search.md#questions).
- **A second person sees the first one's screen.** Impact: Nothing covers the change between two people on one computer. No second person has played from the keyboard.

  Fallback or mitigation: A card between two people, like the [cover card](../design/agents/cover-and-spectator.md#cover-card). Tracked in: [turn-styles.md](../findings/tuner/turns/turn-styles.md#questions).
- **The player's autosaves stay off.** Impact: The agent players mod turns them off in its own games. If the game crashes after a save of the options, they stay off.

  Fallback or mitigation: With that mod on, the main menu turns them back on. Tracked in: [autosaves.md](../findings/tuner/autosaves.md#a-switch-for-the-mods-games-only).
