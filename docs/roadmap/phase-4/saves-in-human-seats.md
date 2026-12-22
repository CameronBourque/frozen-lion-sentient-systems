# Saves in human seats

Test whether a game with agents in human seats loads from a save with its seats, its marks, and the tuner. Part of [phase 4](README.md).

The phase's gate needs a reload to an earlier save, so this test comes before the others. The game saves to `Saves\Multi\`, and no load of such a save is tested. See [multiplayer.md](../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans).

## Tasks

1. **Load.** Host a game with two agents as [human-seats.md](../../findings/tuner/human-seats.md#method) does, mark them with a player configuration value, play three rounds, and save. Exit to the main menu, and load the save with `Network.LoadGame` and `SERVER_TYPE_STEAM`.

   Check the tuner, each seat's `IsHuman()`, and each mark, then play three more rounds. Commit: `docs: test loading a game with agents in human seats`.
2. **Load from the game's menu.** Load the same save from the game's own load screen. Check the seats and the tuner again. Commit: `docs: test loading an agent game from the menu`.

## Done when

A finding says how to load a game with agents in human seats with the tuner open, from the tuner and from the game's menu.

## Record

- [findings/tuner/multiplayer.md](../../findings/tuner/multiplayer.md#questions): question 1.
