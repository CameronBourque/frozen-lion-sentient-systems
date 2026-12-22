# Choose the game mode

Choose the game mode for you and several agents, and how the **Agent** option is built, from the tests before it. Part of [phase 4](README.md).

## Tasks

1. **Game mode.** In [slot-type.md](../../design/agents/slot-type.md#game-modes), fill in the game mode for each mix of players, and add the decision and its reason.

   Weigh a single-player game where the human player moves between people and agents against hotseat through another way into the game's Lua.

   Use the results of [deals between held-back players](../../findings/actions/diplomacy/between-held-back-players.md), [two people in single player](../../findings/lua/computer-slots/second-person.md), [the player apart from the view](player-apart-from-view.md), and [your UI during agent turns](your-ui-during-agent-turns.md).

   If your UI can stay yours, add a build step for it before the cover card, and say what the card still covers. Commit: `docs: choose the game mode for you and several agents`.
2. **Agent option.** In [slot-type.md](../../design/agents/slot-type.md), say how the **Agent** option is built and where it is set: the setup screen, a screen of the mod's own, or the bridge window. Say which mod holds it. If it isn't core, change the scope in the later steps' titles.

   Commit: `docs: choose how the Agent option is built`.
3. **Risks.** In [risks.md](../../risks.md), settle the hotseat risks, and add any risk the tests found. Commit: `docs: update the risks from the computer slot tests`.

If the tests show that an agent can't play a computer slot, or that a deal between two held-back players can't be settled, stop here, and plan the rest of the phase again from the fallbacks in [risks.md](../../risks.md).

## Done when

[slot-type.md](../../design/agents/slot-type.md) has no open game mode, and the later steps match its choices.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md): the choices.
- [design/core/mod/lines.md](../../design/core/mod/lines.md): how the core mod decides which players are agent players.
- [risks.md](../../risks.md): the settled and new risks.
