# Two agents in one game

Play two agents at once through one bridge, and write the metrics once per game turn. Part of [phase 4](README.md).

One bridge [played two agents](../../findings/agent-runs/beside-you.md#what-we-know-now) with a test copy of the mod.

## Tasks

1. **Metrics.** `src/agents/loop.ts` keeps the turns it has written for each agent, so two agents write each player's line twice. Write the metrics at the first agent turn of each game turn only. Commit: `fix(core): write the metrics once per game turn`.
2. **Turn signals.** Test that a turn signal for an agent whose end turn is held logs `turn_skipped`, and that the next game turn plays. An agent's turn can begin again during its switch, and the bridge must not play it twice. Commit: `test(core): skip a turn that begins again during its switch`.
3. **Game.** Play 10 turns with you and two agents from the lobby, with a reconnect and a load during an agent's turn. Commit: `docs: play beside two agents from the lobby`.

## Done when

Each agent plays each of the 10 turns once, the metrics file has one line for each player each turn, and the run survives the reconnect and the load.

## Record

- [design/agents/turn-loop/turn-signal.md](../../design/agents/turn-loop/turn-signal.md): two agents in one game turn.
- [design/evaluation/metrics-line.md](../../design/evaluation/metrics-line.md): one line for each player each game turn, however many agents play.
- [findings/agent-runs/beside-you.md](../../findings/agent-runs/beside-you.md): the 10 turns, and the wait when you end your turn first.
