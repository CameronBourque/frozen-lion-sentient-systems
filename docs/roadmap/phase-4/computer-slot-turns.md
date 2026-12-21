# Computer slot turns

Test when a computer player's turn starts, and whether the turn can wait for an agent. Part of [phase 4](README.md).

This is question 3 of the [computer slot test](../../design/agents/slot-type.md#computer-slot-test). Turn processing can't wait for a model, and computer players may move while you do. Run each task with the native AI held back in the way [findings/lua/computer-slots/hold-back.md](../../findings/lua/computer-slots/hold-back.md#what-we-know-now) describes, because holding it back may change when the turn runs.

## Tasks

1. **Turn events.** Log the time of `GameEvents.PlayerTurnStarted`, `Events.PlayerTurnActivated`, and the end of the turn for the human and for two computer players over three turns. Commit: `docs: record when computer players take their turns`.
2. **Waiting.** Try to keep the turn from ending while a computer player has an agent action left, such as with an end turn block or an unfinished request. Check whether the human's turn and the other computer players wait too. Commit: `docs: test holding the turn for a computer slot agent`.

## Done when

A finding in `docs/findings/lua/computer-slots/` says when a computer slot agent can act, and how the turn waits for it, or that it can't.

## Record

- A finding in `docs/findings/lua/computer-slots/`: the results.
- [design/agents/turn-loop/turn-signal.md](../../design/agents/turn-loop/turn-signal.md): note what the turn signal needs for a computer slot.
