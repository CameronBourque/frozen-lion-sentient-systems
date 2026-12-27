# Agent option

Add the **Agent** option to each seat of the lobby but yours, and save the mark with the game. Part of [phase 4](README.md).

How the option is built and where it is set is in [agent-option.md](../../design/agents/slot-type/agent-option.md). The personality and sweat level dropdowns stay in [phase 6](../phase-6/README.md).

## Tasks

1. **Option.** Add **Agent** to each seat of the lobby but yours, with its text. Its seat starts the game as a human seat. Commit: `feat(agents): add the Agent option to the lobby`.
2. **Marks.** Before the host, write a player configuration value for each agent's seat, and another for each other human seat. Start their keys with `SENTIENT_SYSTEMS_`. Commit: `feat(agents): save the Agent mark with the game`.

## Done when

You set two seats to **Agent**, start the game, and read each seat's mark in game and after a reload.

## Record

- [design/agents/slot-type/agent-option.md](../../design/agents/slot-type/agent-option.md): the option and the marks as built.
