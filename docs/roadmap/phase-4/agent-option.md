# Agent option

Add the **Agent** option to each seat of the lobby, and save the mark with the game. Part of [phase 4](README.md).

How the option is built and where it is set is in [slot-type.md](../../design/agents/slot-type.md#agent-option). The personality and sweat level dropdowns stay in [phase 6](../phase-6/README.md).

## Tasks

1. **Option.** Add **Agent** to each seat of the lobby, with its text. Commit: `feat(agents): add the Agent option to the lobby`.
2. **Mark.** When a game starts, save the mark for each **Agent** slot with the game, as a player configuration value. Commit: `feat(agents): save the Agent mark with the game`.

## Done when

You set two seats to **Agent**, start the game, and read both marks in game and after a reload.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md): the option as built.
