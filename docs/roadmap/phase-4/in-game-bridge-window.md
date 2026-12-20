# Bridge window in the game

Test whether the bridge window's controls could live in a panel in the game. Part of [phase 4](README.md).

This step only tests. Building the panel is a later phase's work.

## Tasks

1. **Finding.** Add `docs/findings/tuner/in-game-controls.md*` with this step's questions and a method. List it in the folder's index. Commit: `docs: add the in-game controls finding`.
2. **Round trip.** In a test copy of the core mod, add an in-game button that prints a tagged line. Have a probe script answer it through the tuner, and show the answer in the panel. Time the round trip. Commit: `docs: test a round trip from an in-game button to the bridge`.
3. **Cost.** List what a panel with the window's controls needs, such as text input for setup, and which of those the game's UI has. Commit: `docs: list what in-game bridge controls need`.

## Done when

`docs/findings/tuner/in-game-controls.md*` says whether an in-game panel can drive the bridge, how fast, and what it would take.

## Record

- `docs/findings/tuner/in-game-controls.md*`: the method, results, and list.
- [roadmap/phase-6/README.md](../phase-6/README.md#scope): if it works, note the panel next to the in-game settings.
