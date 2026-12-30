# Game over from the agents a run has played

The bridge ends the run once every agent it has played in this run is defeated, so in a game with two agents a run can stop while one agent still lives.

This debt blocks no phase or step. Pick it up with [phase 4](../roadmap/phase-4/README.md), when a game first has more than one agent. With one agent, the agent that the check finds defeated is the only one, so the run ends correctly. How phase 4 tracks several agents decides the fix.

## Now

- `turnSignal` in `packages/core/bridge/src/agents/turn-signal.ts` builds an agent the first time a turn signal names its player, and keeps it in `agents`. Each start makes a new turn signal, so `agents` starts empty on each run.
- On `agent_defeated`, it calls `onGameOver` with "Every agent was defeated" when every player in `agents` is in `defeated`. **Game over** in [design/agents/turn-loop/stopping.md](../design/agents/turn-loop/stopping.md) states that rule.
- With agents in players 1 and 2, a run that starts again plays player 1's turn. If player 1 is defeated before player 2's first turn in that run, `agents` holds only player 1, and the run stops as game over.
- With `agents` empty, `[...agents.keys()].every(...)` is `true`, so any `agent_defeated` line ends the run.

## Proposal

Check the game's agent players, not the agents built so far. The core mod prints `AGENT_DEFEATED` only for agent players, so it knows them. It could print a game over line of its own once no agent player is alive, and the bridge would stop on that line as it does on `GAME_OVER`.

If the bridge keeps the check, it needs the list of agent players from the core mod on each connect and load.

## Questions

- Which side owns the rule, the core mod or the bridge? A rule in the core mod needs a new line in [design/core/mod/lines/load-and-end.md](../design/core/mod/lines/load-and-end.md#game-over-lines).
- Can a defeated player return to the game? If not, the check needs no undo.

## Done when

A run in a game with two agents stops as game over only when both are defeated, whatever turns the run has played, and a test covers a defeat before the second agent's first turn.
