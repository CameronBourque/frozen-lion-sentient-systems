# Checkpoint IDs

Write a new checkpoint ID into the game after each agent turn, and send it to the bridge. Part of [phase 4](README.md).

The design is in [memory.md](../../design/memory.md#checkpoint-ids). The Lua state that writes the ID comes from the [saved game property](saved-game-property.md) test. When an agent turn ends comes from the [agents' turn ends](agent-turn-ends.md).

## Tasks

1. **New ID.** When each agent turn ends, have the core mod's [gameplay script](agent-visibility.md) write a new UUID into a game property, and print a checkpoint line with it. Commit: `feat(core): write a checkpoint ID after each agent turn`.
2. **Bridge.** Parse the line, and read the ID on each connect and load from `SentientSystems_Resync()`. Keep the current ID in the session. Commit: `feat(core): read the checkpoint ID in the bridge`.

## Done when

The bridge logs a new checkpoint ID after each agent turn, and the same ID after a reload of a save made after that turn.

## Record

- [design/core/mod/README.md](../../design/core/mod/README.md#checkpoint-id): the script and the property.
- [design/core/mod/lines.md](../../design/core/mod/lines.md): the checkpoint line and its resync.
