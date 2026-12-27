# Turn styles

Choose simultaneous, dynamic, or one at a time in the lobby. Part of [phase 4](README.md).

The design is in [game-modes.md](../../design/agents/slot-type/game-modes.md#turn-styles), and the data that sets a style is in [turn-style-data.md](../../findings/tuner/turn-style-data.md#method).

## Tasks

1. **Data.** Add a criterion and an `UpdateDatabase` action for each style to the agent players mod, picked by a game configuration value of its own. Commit: `feat(agents): set the turn style from game data`.
2. **Choice.** Add the turn style to the lobby, with simultaneous as the default. Offer only one at a time when several seats are people. Commit: `feat(agents): choose the turn style in the lobby`.

## Done when

A hosted game starts in each style, and keeps it after a load. With two people, the lobby offers one at a time only.

## Record

- [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md#turn-styles): the setting's name, and the styles as built.
