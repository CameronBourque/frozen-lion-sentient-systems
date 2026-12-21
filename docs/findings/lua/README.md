# Lua states

The Lua states in the running game, what each one can call, and how the list changes. See the [findings index](../README.md).

| File | Topic |
| --- | --- |
| [contexts.md](contexts.md) | Lua states and what each one can call |
| [computer-slots/](computer-slots/README.md) | Whether an agent can play a computer slot: holding back the native AI, which requests act for that player, and when its turn runs |
| [dialect.md](dialect.md) | The game's Lua against Lua 5.1.5: version, numbers, library functions, and errors |
| [front-end.md](front-end.md) | The calls that set up and start a game from the main menu, auto-start, and the terms screens |
| [player-marks.md](player-marks.md) | How the mod can mark one player as an agent, which Lua states read the mark, and whether it survives a reload |
| [setup-screen.md](setup-screen.md) | Whether a mod adds a game mode or a game parameter to the setup screen with data alone, and how a game reads it |
| [slots.md](slots.md) | Which player is human after a single-player host, an all-computer host, and autoplay |
| [patterns.md](patterns.md) | How the game's Lua matches the character classes of a pattern against UTF-8 text |
| [state-list.md](state-list.md) | The Lua state list, and how it changes over a session and during a load |
