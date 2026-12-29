# Two agents in one game

Play two agents at once through one bridge, write the metrics once per game turn, and name the player on each agent's log records. Part of [phase 4](README.md).

One bridge [played two agents](../../findings/agent-runs/beside-you.md#what-we-know-now) with a test copy of the mod.

## Tasks

1. **Metrics.** Each agent keeps its own list of the turns it has written, so two agents write each player's line twice. Keep one list in `src/agents/turn-signal.ts` for all of them.

   Add the turn to the list before the write starts, because both agents can start at once. On a load, keep only the loaded turn, so that the [reload rule](../../design/evaluation/metrics-line.md#turns-and-failures) stays as it is. Commit: `fix(core): write the metrics once per game turn`.
2. **Model calls.** Add the player to each `model_call` record. In `src/evaluation/reliability.ts`, count only the measured agent's calls. A record with no player counts as it does today. Commit: `fix(core): count only the measured agent's model calls`.
3. **Log records.** Add the player to the `read`, `action_late`, `action_changes_failed`, and `memory_unreadable` records. In `src/events.ts`, rename `playerId` to `player` in the fields of the `turn`, `session`, and `agent_defeated` records.

   The [logs command](logs-command.md) can then filter every agent's records by one field. Commit: `fix(core): name the player on every agent record`.
4. **Turn signals.** Test a reconnect while an ended turn is active again, as in a [World Congress session](../../design/agents/turn-loop/turn-ends.md#a-world-congress-session). `SentientSystems_Resync()` prints the turn without `again`, so the bridge may skip it as one that ended.

   Fix it if the bridge skips the turn. Commit: `fix(core): play a turn that began again before a reconnect`.
5. **Game.** Play 10 turns with you and two agents from the lobby, with a reconnect and a load during an agent's turn. Commit: `docs: play beside two agents from the lobby`.

## Done when

Each agent plays each of the 10 turns once, and the run survives the reconnect and the load. The metrics file has one line for each player each turn, and the report counts one agent's model calls. Each log record about an agent has its `player`.

## Record

- [design/agents/turn-loop/turn-signal.md](../../design/agents/turn-loop/turn-signal.md): two agents in one game turn, and the reconnect.
- [design/core/bridge/logs.md](../../design/core/bridge/logs.md): the `player` field, and the example record.
- [design/evaluation/metrics-line.md](../../design/evaluation/metrics-line.md): one line for each player each game turn, however many agents play.
- [design/evaluation/reliability.md](../../design/evaluation/reliability.md): whose model calls the report counts.
- [findings/agent-runs/beside-you.md](../../findings/agent-runs/beside-you.md): the 10 turns, and the wait when you end your turn first.
