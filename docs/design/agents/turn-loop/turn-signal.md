# Turn signal

How the bridge starts each agent's turn from the core mod's signal. Part of the [turn loop](README.md).

`turnSignal(context)` in `src/agents/turn-signal.ts` starts a turn on each `AGENT_TURN` line, from the game's turn event or from the [resync on connect](../../core/bridge/connect-and-load.md). The core mod prints the line only for agent players, so the bridge plays every player it names, and keeps no list of its own.

The first signal for a player builds its agent: the system prompt, an in-process MCP server whose tools act for that player, and the player's memory folder. Later turns reuse it.

One turn runs at a time for each agent. A turn signal while the agent's turn still runs logs `turn_waiting` with the signal's game turn, and plays once that turn ends. A signal on a turn the agent already ended logs `turn_skipped`, as [one turn](README.md#one-turn) says.

A game load cancels the running turns and resets the agents, as [game-load.md](../game-load.md) says. A turn that ends logs `turn_ended` with the game turn it ended, and one that throws logs `turn_failed` as a warning and [stops the run](stopping.md), as a turn that stops does.

An agent in a computer slot gets its turn the same way. The core mod's hold-back handler makes it the human player and the local player at its turn start, before `PlayerTurnActivated` fires, so the line prints for it.

Its turn stays open until its end turn, and every later player waits, so the bridge needs no timer of its own. See [findings/lua/computer-slots/turns.md](../../../findings/lua/computer-slots/turns.md#what-we-know-now).

The agents play in any run mode with a [runner](README.md#runners).

With the MCP [connection](../../core/bridge-window/control/session.md#connection), the bridge logs `connection` with "An MCP client plays the turns", walks no [picker](../../core/picker/README.md), starts no run, and plays no turns, because the MCP client plays them. A model playing too would act on the same turn and cost model calls.

## The local seat

The game ends the turn of the local player only, so the agent players mod makes an agent the local player to end its turn beside you. `SentientSystems_SwitchSeat(playerID)` in `UI/SentientSystemsAgents_Seats.lua` makes the switch:

1. It calls `setLocalPlayer`, which `Scripts/SentientSystemsAgents_Gameplay.lua` shares in `ExposedMembers.SentientSystemsAgents`. Only a gameplay script [can move the seat](../../../findings/lua/computer-slots/kept-view.md#what-we-know-now).
2. In the same call, it sets every other seat that the lobby marked back to a human one. The game [gives the seat that a switch leaves to the native AI](../../../findings/tuner/human-seats.md#what-we-know-now), which would play that turn at once.

It leaves a defeated player's seat alone. `Events.LocalPlayerChanged` fires later, so an end turn sent before that event would end the wrong turn.

What calls it is still to be built, in [agent-turn-ends.md](../../../roadmap/phase-4/agent-turn-ends.md).

## Decisions

| Decision | Reason |
| --- | --- |
| A turn signal while the turn runs waits for it, not skipped | The game can start the next turn before the last one's end returns, as after a World Congress vote. A skipped signal never comes again, so the game waits forever |
| The bridge plays every player that `AGENT_TURN` names, with no list of agents in the config | The core mod decides which players are agents, and agent slots save with the game, as [settings.md](../../core/bridge/settings.md) says. A computer slot agent needs no bridge change |
| The gameplay script has a table of its own, not core's shared one | Core makes its table again each time its UI script loads, which would erase the function |
| A switch sets back every marked seat, not only the one it leaves | A seat that was lost in an earlier switch comes back too |
