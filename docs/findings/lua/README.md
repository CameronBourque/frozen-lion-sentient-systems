# Lua states

The Lua states in the running game, what each one can call, and how the list changes. See the [findings index](../README.md).

| File | Topic |
| --- | --- |
| [contexts.md](contexts.md) | Lua states and what each one can call |
| [computer-slots/](computer-slots/README.md) | Whether an agent can play a computer slot: holding back the native AI, which requests act for that player, and when its turn runs |
| [dialect.md](dialect.md) | The game's Lua against Lua 5.1.5: version, numbers, library functions, and errors |
| [front-end/](front-end/README.md) | The calls that set up and start a game from the main menu, auto-start, the terms screens, and what a mod can run in the front end |
| [setup-screen/](setup-screen/README.md) | What a mod adds to the setup screen with data alone: a game mode, a game parameter, and slot options. How the mod can mark a player as an agent |
| [script-load-order.md](script-load-order.md) | Which of one mod's two script types loads first, the gameplay script or the UI script |
| [slots.md](slots.md) | Which player is human after a single-player host, an all-computer host, and autoplay |
| [save-ids.md](save-ids.md) | Whether a mod can give each save an ID of its own, and what it can make one from |
| [save-screens.md](save-screens.md) | How the mod can point the game's save screen, quicksaves, and load screen at a folder of its own, and leave other games alone |
| [in-game-load.md](in-game-load.md) | Whether a hosted game can load a save as a hosted game, and how the main menu can finish that load |
| [new-or-loaded.md](new-or-loaded.md) | Whether the core mod can tell a new game from a loaded save at the loading screen, and what the game saves before that |
| [patterns.md](patterns.md) | How the game's Lua matches the character classes of a pattern against UTF-8 text |
| [state-list.md](state-list.md) | The Lua state list, and how it changes over a session and during a load |
