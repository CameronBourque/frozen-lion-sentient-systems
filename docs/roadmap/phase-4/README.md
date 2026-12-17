# Phase 4: You and several agents

This phase adds games with a human and several agents, the cover card, and memory snapshots that survive reloads.

**Gate.** You play a game against two agents, with at least one reload to an earlier save.

## Scope

- Run the [computer slot test](../../design/agents/slot-type.md#computer-slot-test), and pick the game mode for you and several agents
- Handle the hotseat pass screen, if that game mode is hotseat
- For an agent in a computer slot, remove the [diplomacy session](../phase-1/done/turn-actions.md#diplomacy-sessions) state, the closing of goodbye sessions, and their messages. No leader screen opens between two AIs or two humans. Give the agent only what the computer slot test finds a native AI gets, and match the messages in a human slot to it
- Cover card during agent turns
- Verify that no agent sees outside its fog of war
- Checkpoint IDs and memory snapshots, and the checkpoint ID on each [metrics line](../../design/evaluation/metrics-line.md)
- Remove the phase 2 rule that moves stale memory aside on turn 1 or an earlier turn, since a restored snapshot replaces it. See [memory.md](../../design/memory.md)
- Order the state for the prompt cache, so each turn's first call reads the parts that rarely change from the cache, before several agents each pay for their own state. Measure the saving on the MVP gate's autosaves. See [prompt.md](../../design/agents/prompt.md#across-turns)
- A `logs` command in the bridge executable that filters a log file by level, event, and player, since several agents write to one log
- End the run as game over only once every agent player in the game is defeated, not every agent the run has played. See [defeated-agents-check.md](../../tech-debt/defeated-agents-check.md)

Design: [agents/slot-type.md](../../design/agents/slot-type.md), [agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md), [memory.md](../../design/memory.md#checkpoint-ids). Open questions: [game-api.md](../../findings/game-api.md#questions), questions 1 and 2. The active player in hotseat is answered in [game-api.md](../../findings/game-api.md#active-player).

## Steps

Not broken down yet. When it is, the scope items become steps, and we remove this list.
