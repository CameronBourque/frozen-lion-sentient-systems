# Load in the pause menu

Bring **Load Game** back to the pause menu of the mod's games, so that you can load a save without a trip through the lobby. Part of [phase 4](README.md).

The game hides the button in every multiplayer game, and the mod's games are hosted. A hosted game [can't load another one](../../findings/lua/in-game-load.md#a-load-in-the-game), but it can hand the save to the main menu, which [loads it with no click](../../findings/lua/in-game-load.md#a-load-that-the-main-menu-finishes).

You get a load wherever the game [offers one](../../findings/lua/in-game-load.md#the-pause-menu), which is in single player, and in the mod's hosted games too:

| Game | Button | Load |
| --- | --- | --- |
| Ordinary single player, online or offline | The game's | The game's, unchanged |
| The mod's hosted game, with a connection | The mod's | Through the main menu, as a hosted game |
| The mod's hosted game, after the connection drops | The mod's, gray | Waits for the [local game](local-game.md) |
| The mod's game with several people, of either kind | None, as in hotseat | From the lobby |
| The mod's local game | The game's | Comes with the [local game](local-game.md) |
| Ordinary hotseat or online game | None, as in the game | None |

A load with no connection has to wait, because the save can only load as a single-player game then. The agents [lose their human seats](../../findings/tuner/local-human-seats.md#what-we-know-now) in one until the local game step gives them back.

## Tasks

1. **Shared launch.** The main menu entry hosts, loads, and launches every game. The lobby and its load screen ask it to, and hold no launch handler of their own.

   Only one file picks the kind of game, so the local game step changes one place. Commit: `refactor(agents): share the launch of a hosted game`.
2. **Handover.** Use the lobby's load screen script for the pause menu's `LoadGameMenu` too, in the mod's games only. There, a load stores the save and exits to the main menu. The main menu entry takes the save, clears it, and loads it after the menu has reset the game's setup.

   Check that a load that fails leaves you at the main menu, that the next visit to the menu loads nothing, and that the next game starts. Commit: `refactor(agents): finish a game's load at the main menu`.
3. **Button.** Add a **Load Game** button of the mod's own to the pause menu's stack, after **Save Game**, in the mod's hosted games only. The menu's scripts stay as they are, so the expansions' changes to it do too.

   Leave it out when more than one seat has the `SENTIENT_SYSTEMS_HUMAN` mark, because the game's hotseat has no load either. Agents don't count.

   It's on whenever **Save Game** is, also when it isn't your turn. It's gray with no connection, with the lobby's tooltip, and it changes when the connection drops or comes back. Commit: `feat(agents): load a game from the pause menu`.

## Done when

In a game from the lobby, **Load Game** in the pause menu gets you to a save and to an autosave, and both play on with the same seats, marks, and turn style. With no connection, the button is gray. A game with two people has no button, and its save loads from the lobby.

An ordinary single-player game loads from its pause menu with the mod on, online and with Steam in offline mode. An ordinary hosted game still has no **Load Game** there.

## Record

- [findings/lua/in-game-load.md](../../findings/lua/in-game-load.md): whether the mod's own code can load the save as the main menu opens.
- [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md#saves): the button and what it opens.
- [packages/agents/README.md](../../../packages/agents/README.md): how to load a save during a game.
