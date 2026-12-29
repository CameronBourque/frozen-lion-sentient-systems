# Load in the pause menu

Bring **Load Game** back to the pause menu of the mod's games, so that you can load a save without a trip through the lobby. Part of [phase 4](README.md).

The game hides the button in every multiplayer game, and the mod's games are hosted. The lobby's load screen already lists the mod's folder and its autosaves, as [game-modes.md](../../design/agents/slot-type/game-modes.md#saves) says.

## Tasks

1. **Test.** From a hosted game of the mod, load a save as a hosted game from the tuner. A comment in the game's `LocalPlayerActionSupport.lua` says that multiplayer games have to be loaded from the front end, so this can fail.

   Check that the game reaches the map, which needs a call to `Network.LaunchGame()` after the [load](../../findings/tuner/human-seat-saves.md#from-the-games-load-screen). Check the seats, the marks, the turn style, the tuner, and the player's autosave setting too. Commit: `docs: check a load from inside a hosted game`.
2. **Button.** Show **Load Game** in the pause menu, in the mod's games only, and keep the expansions' own changes to that menu. It's gray when it isn't your turn, as **Save Game** is.

   If the test passes, the button opens the load screen on the mod's folder. If it fails, the button exits to the main menu, and opens the lobby's load screen there. Commit: `feat(agents): load a game from the pause menu`.

## Done when

In a game from the lobby, **Load Game** in the pause menu gets you to a save and to an autosave, and both play on with the same seats, marks, and turn style. An ordinary hosted game still has no **Load Game** in its pause menu, and an ordinary local game has the game's own.

## Record

- [findings/lua/save-screens.md](../../findings/lua/save-screens.md): whether a hosted game loads from inside another one.
- [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md#saves): the button and what it opens.
- [packages/agents/README.md](../../../packages/agents/README.md): how to load a save during a game.
