# Agent option

Add the **Agent** option to each player slot, and save the mark with the game. Part of [phase 4](README.md).

How the option is built and where it is set comes from [choose-game-mode.md](choose-game-mode.md). The personality and sweat level dropdowns stay in [phase 6](../phase-6/README.md).

## Tasks

1. **Option.** Add **Agent** to each slot as [slot-type.md](../../design/agents/slot-type.md) chooses, with its text. Commit: `feat(core): add the Agent option to the setup screen`.
2. **Mark.** When a game starts, save the mark for each **Agent** slot with the game, in the way the tests found. Commit: `feat(core): save the Agent mark with the game`.

## Done when

You set two computer slots to **Agent**, start the game, and read both marks in game and after a reload.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md): the option as built.
- [glossary/agents.md](../../glossary/agents.md): settle which engine slot type holds an **Agent** slot.
