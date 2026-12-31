# Turn signal

How the bridge starts each agent's turn from the core mod's signal. Part of the [turn loop](README.md).

`turnSignal(context)` in `src/agents/turn-signal.ts` starts a turn on each `AGENT_TURN` line, from the game's turn event or from the [resync on connect](../../core/bridge/connect-and-load.md). The core mod prints the line only for agent players, so the bridge plays every player it names, and keeps no list of its own.

The first signal for a player builds its agent: the system prompt, an in-process MCP server whose tools act for that player, and the player's [memory](../../memory.md#restore). Later turns reuse it. Each turn starts with a read of the agent's [name](../../core/mod/game.md#name), which its [records](../../core/bridge/logs.md) hold.

One turn runs at a time for each agent. A signal on a [start of a turn](../../core/mod/lines/turns.md#turn-events) the agent already ended logs `turn_skipped`, as [one turn](README.md#one-turn) says.

The game turn and the `again` count name one start of a turn. A resync names the same start as the event did, so the bridge plays a start whose signal was lost while it was disconnected, and skips one that it already played.

## Signals that wait

A signal that comes while the agent's turn still runs plays once that turn ends. A turn signal logs `turn_waiting` with its game turn, and a [session signal](answer-turns.md#the-signal) logs `session_waiting`.

The signals play in the order they came. Only the newest of each kind waits, since one answer turn answers every open screen. One that the turn before it already ended or answered plays nothing.

## A defeated agent

One run plays every agent, so a defeated agent stops playing and the run stays on for the others. On [`AGENT_DEFEATED`](../../core/mod/lines/load-and-end.md#game-over-lines), the bridge ends that agent's part:

1. It cancels the agent's turn and the model call in progress, and logs `turn_cancelled`. It sends no end turn.
2. It drops the signals that wait for the agent.
3. It [closes the leader screens](answer-turns.md#with-no-answer) that are open with the agent.

Nothing goes to its model after that, because the core mod prints no turn or session line for a defeated agent. A load of a save from before the defeat brings the agent back, and its next line starts its turn.

The run ends once [no agent is left](stopping.md).

## Agents and games

Two agents can play the same game turn at once, each with its own turn. They share what belongs to the game, such as the set of game turns whose [metrics lines](../../evaluation/metrics-line.md#turns-and-failures) are written.

A game load cancels the running turns and resets the agents, as [game-load.md](../game-load.md) says. A turn that ends logs `turn_ended` with the game turn it ended, and one that throws logs `turn_failed` as a warning and [stops the run](stopping.md), as a turn that stops does.

An agent in a computer slot gets its turn the same way. The core mod's hold-back handler makes it the human player and the local player at its turn start, before `PlayerTurnActivated` fires, so the line prints for it.

Its turn stays open until its end turn, and every later player waits, so the bridge needs no timer of its own. See [findings/lua/computer-slots/turns.md](../../../findings/lua/computer-slots/turns.md#what-we-know-now).

The agents play in any run mode with a [runner](README.md#runners).

With the MCP [connection](../../core/bridge-window/control/session.md#connection), the bridge logs `connection` with "An MCP client plays the turns", walks no [picker](../../core/picker/README.md), starts no run, and plays no turns, because the MCP client plays them. A model playing too would act on the same turn and cost model calls.

An agent beside you gets no signal for a turn that it is [done](../../architecture/held-requests.md#agents-that-are-done) with. How that turn ends is in [turn-ends.md](turn-ends.md).

## Decisions

| Decision | Reason |
| --- | --- |
| A signal while the turn runs waits for it, not skipped | The game can start the next turn, or open a screen at the agent's switch, before the last turn's end returns. A skipped signal never comes again, so the game waits forever |
| The turn line counts the times a turn started again, on the event and the resync alike | A session or a cancelled end keeps the turn number. Without the count, a resync's line looks like the turn the agent already ended, or like one more start of a turn it is still playing |
| A defeated agent leaves no mark in the bridge | The core mod names only living agents, so nothing would read the mark, and a load of an earlier save would have to clear it |
| The bridge plays every player that `AGENT_TURN` names, with no list of agents in the config | The core mod decides which players are agents, and agent slots save with the game, as [settings.md](../../core/bridge/settings.md) says. A computer slot agent needs no bridge change |
