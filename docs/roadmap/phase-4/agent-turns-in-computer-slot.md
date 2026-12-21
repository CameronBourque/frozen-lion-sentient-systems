# Agent turns in a computer slot

Let an agent play a computer slot's turn before the turn ends, and write the metrics once per game turn when several agents play. Part of [phase 4](README.md).

The held-back player's turn already waits for its end turn, with every later player waiting too, so this step adds no wait of its own.

The native AI held back makes that player human at its turn start, so `PlayerTurnActivated` prints `AGENT_TURN` for it. See [turns.md](../../findings/lua/computer-slots/turns.md#what-we-know-now).

The MCP tools' player is the local player, which is another player outside the agent's turn. See [requests.md](../../findings/lua/computer-slots/requests.md#what-assumes-the-local-player).

## Tasks

1. **Turn line.** Check that `AGENT_TURN` prints once at the start of each turn of an agent in a computer slot, and that `SentientSystems_Resync()` prints it when a reconnect or a load lands in that turn.
   Add a Lua test for a marked computer player whose turn is active. Commit: `test(core): signal agent turns in computer slots`.
2. **Metrics once per turn.** `src/agents/loop.ts` writes the metrics file at the start of each agent turn, so two agents write each player's line twice. Write it at the first agent turn of each game turn only, with a test. Commit: `fix(core): write the metrics once per game turn`.
3. **Two agents.** Check that the bridge plays two agents in one game turn, each in its own turn and one after the other, and logs each with its player. Commit: `test(core): play two agents in one turn`.

## Done when

In a game with you and two agents in computer slots, each agent plays a full turn through the MCP tools before the turn ends, the metrics file has one line for each player each turn, and the run survives a reconnect during an agent's turn.

## Record

- [design/agents/turn-loop/turn-signal.md](../../design/agents/turn-loop/turn-signal.md): two agents in one game turn.
- [design/core/mod/lines.md](../../design/core/mod/lines.md#turn-events): when the line prints.
- [design/evaluation/metrics-line.md](../../design/evaluation/metrics-line.md): one line for each player each game turn, however many agents play.
