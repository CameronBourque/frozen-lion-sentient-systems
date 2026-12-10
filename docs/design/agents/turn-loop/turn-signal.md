# Turn signal

How the bridge starts each agent's turn from the core mod's signal. Part of the [turn loop](README.md).

`turnSignal(context)` in `src/agents/turn-signal.ts` starts a turn on each `AGENT_TURN` line, from the game's turn event or from the [resync on connect](../../core/bridge.md). The core mod prints the line only for agent players, so the bridge plays every player it names, and keeps no list of its own.

The first signal for a player builds its agent: the system prompt, an in-process MCP server whose tools act for that player, and the player's memory folder. Later turns reuse it.

One turn runs at a time for each agent. A turn signal while the agent's turn still runs logs `turn_waiting` with the signal's game turn, and plays once that turn ends. A signal on a turn the agent already ended logs `turn_skipped`, as [one turn](README.md#one-turn) says.

A game load cancels the running turns and resets the agents, as [game-load.md](../game-load.md) says. A turn that ends logs `turn_ended` with the game turn it ended, and one that throws logs `turn_failed` as a warning and [stops the run](stopping.md), as a turn that stops does.

The agents play in any run mode with a [runner](README.md#runners). With no model, or without a terminal when the saved model can't play in its run mode, the bridge logs `agents_off` once and plays no turns.

With the MCP [connection](../../core/bridge-window/control/session.md#connection), the bridge skips the [picker](../../core/picker/README.md) at launch, starts no run, and plays no turns, because the MCP client plays them. A model playing too would act on the same turn and cost model calls.

## Decisions

| Decision | Reason |
| --- | --- |
| A turn signal while the turn runs waits for it, not skipped | The game can start the next turn before the last one's end returns, as after a World Congress vote. A skipped signal never comes again, so the game waits forever |
| The bridge plays every player that `AGENT_TURN` names, with no list of agents in the config | The core mod decides which players are agents, and agent slots save with the game, as [settings.md](../../core/settings.md) says. A computer slot agent needs no bridge change |
