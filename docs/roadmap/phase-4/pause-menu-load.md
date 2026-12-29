# Load in the pause menu

Bring **Load Game** back to the pause menu of the mod's games, so that you can load a save without a trip through the lobby. Part of [phase 4](README.md).

The game hides the button in every multiplayer game, and the mod's games are hosted. A hosted game [can't load another one](../../findings/lua/in-game-load.md#a-load-in-the-game), but it can hand the save to the main menu, which [loads it with no click](../../findings/lua/in-game-load.md#a-load-that-the-main-menu-finishes).

## Tasks

1. **Shared launch.** Move the hosted load and the launch handler out of the lobby's scripts into a file that the lobby and the main menu entry both use. Commit: `refactor(agents): share the launch of a hosted game`.
2. **Handover.** Use the lobby's load screen script for the pause menu's `LoadGameMenu` too, in the mod's games only. There, a load stores the save and exits to the main menu. The main menu entry takes the save, clears it, and loads it after the menu has reset the game's setup.

   Check that a load that fails leaves you at the main menu, and that the next visit to the menu loads nothing. Commit: `refactor(agents): finish a game's load at the main menu`.
3. **Button.** Add a **Load Game** button of the mod's own to the pause menu's stack, after **Save Game**, in the mod's games only. The menu's scripts stay as they are, so the expansions' changes to it do too.

   It's on whenever **Save Game** is, also when it isn't your turn. It's gray with no connection, as in the lobby, because the load would leave your game and then fail. Commit: `feat(agents): load a game from the pause menu`.

## Done when

In a game from the lobby, **Load Game** in the pause menu gets you to a save and to an autosave, and both play on with the same seats, marks, and turn style. An ordinary hosted game still has no **Load Game** in its pause menu, and an ordinary local game has the game's own.

## Record

- [findings/lua/in-game-load.md](../../findings/lua/in-game-load.md): whether the mod's own code can load the save as the main menu opens.
- [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md#saves): the button and what it opens.
- [packages/agents/README.md](../../../packages/agents/README.md): how to load a save during a game.
