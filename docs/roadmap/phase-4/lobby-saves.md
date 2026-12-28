# Saves in the lobby

Keep the mod's saves in a folder of their own, and load them from the lobby. Part of [phase 4](README.md).

The calls are in [save-screens.md](../../findings/lua/save-screens.md), and the design is in [game-modes.md](../../design/agents/slot-type/game-modes.md#saves). The pause menu of a hosted game [has no load](../../findings/tuner/human-seat-saves.md#from-the-games-load-screen), so the lobby is the way back into a game.

## Tasks

1. **Save.** Point the game's save screen at `Saves/Sentient Systems/Local/` in the mod's games, and turn its **Cloud** box off there. Commit: `feat(agents): save the mod's games in their own folder`.
2. **Quicksave.** After each quicksave in the mod's games, save again as `quicksave` in that folder. Press the quicksave key once to check it. Commit: `feat(agents): keep quicksaves in the mod's folder`.
3. **Load.** Add **Load** to the lobby. It opens the game's load screen on that folder, without the game's quicksaves, the **Autosaves** box, and the **Cloud** box.

   Load with `INTERNET` defaults and `SERVER_TYPE_STEAM`, and launch it as a new game. Turn **Load** gray when **Start Game** is gray for no connection. Commit: `feat(agents): load a game from the lobby`.

## Done when

You save a game from the pause menu, exit to the main menu, and load it from the lobby, with its seats, marks, and turn style. A quicksave loads from there too. The main menu's own **Load Game** still loads an ordinary save.

## Record

- [findings/lua/save-screens.md](../../findings/lua/save-screens.md#questions): what the quicksave key does.
- [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md#saves): the folder and the load as built.
