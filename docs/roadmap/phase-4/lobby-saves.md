# Saves in the lobby

Keep the mod's saves in a folder of their own, and load them from the lobby. Part of [phase 4](README.md).

The folder and the calls are in [shared-saves.md](../../findings/tuner/shared-saves.md#a-folder-of-the-mods-own). The pause menu of a hosted game [has no load](../../findings/tuner/human-seat-saves.md#from-the-games-load-screen), so the lobby is the way back into a game.

## Tasks

1. **Save test.** Test how a save from the pause menu can go to the mod's folder. No test has tried it, because each one called `Network.SaveGame` with a `Path`. Record what the game's save screen and the quicksave allow. Commit: `docs: test saves to the mod's folder from the pause menu`.
2. **Save.** Send your saves in the mod's games to `Saves/Sentient Systems/Local/`, in the way that the test found. Commit: `feat(agents): save the mod's games in their own folder`.
3. **Load.** Add **Load** to the lobby, with a list of that folder's saves. Load the one you pick with `INTERNET` defaults and `SERVER_TYPE_STEAM`, and launch it as a new game. Commit: `feat(agents): load a game from the lobby`.

## Done when

You save a game from the pause menu, exit to the main menu, and load it from the lobby, with its seats, marks, and turn style. The main menu's own **Load Game** still loads an ordinary save.

## Record

- [findings/tuner/shared-saves.md](../../findings/tuner/shared-saves.md): how the pause menu's save reaches the folder.
- [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md#saves): the folder and the load as built.
