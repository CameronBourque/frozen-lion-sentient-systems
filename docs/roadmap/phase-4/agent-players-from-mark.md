# Agent players from the mark

Pick agent players from the **Agent** mark, not from the human players. Part of [phase 4](README.md).

`IsAgentPlayer` in `UI/SentientSystemsCore_UI.lua` decides which players are agent players, and every agent line goes through it. See [lines.md](../../design/core/mod/lines.md#turn-events).

## Tasks

1. **Mark.** Make `IsAgentPlayer` read the mark, with a Lua test for a marked computer player, a marked human, and an unmarked player. Commit: `feat(core): pick agent players from the Agent option`.
2. **Popups.** Check that the popups and leader screens that the core mod closes for an agent player still close for a marked human, and stay open for you. Commit: `test(core): cover popups for marked and unmarked humans`.

## Done when

In a game with you and two marked computer slots, the bridge gets `AGENT_TURN` for both computer slots and none for you.

## Record

- [design/core/mod/lines.md](../../design/core/mod/lines.md#turn-events): the rule that picks agent players.
