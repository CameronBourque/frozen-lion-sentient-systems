# Single-player agent

Name the agent in single player when a run starts, so that core leaves your game alone when you play it yourself. Part of [phase 4](README.md).

With no [player list](../../design/architecture.md#player-list), core takes every human player as an agent player. It closes your popups in a game that no agent plays, and a run takes your seat.

## Tasks

1. **Core.** Add a function that puts the local player on the list when there is none, and one that takes that seat off again. Neither changes a list that the agent players mod set.

   When the seat goes on the list, close the popups that are open, and turn off the tech, civic, and boost popups. Commit: `feat(core): let the bridge name the single-player agent`.
2. **Runs.** Put the seat on the list before the resync when a run starts, and before the resync of each connect while a run goes on. Take it off when the run stops.

   Commit: `feat(core): name the single-player agent when a run starts`.
3. **MCP client.** An outside MCP client plays your seat with no run. Put the seat on the list at its first action, not at a read, because an advisor reads too. Decide when the seat comes off again.

   Commit: `feat(core): name the single-player agent for an MCP client`.
4. **Fallback.** With no list, count no player as an agent player. Change the Lua tests that rely on a human player with no list. Commit: `fix(core): leave your popups open when no agent plays`.

## Done when

With only the core mod on, you play five turns of a single-player game with no run. Each popup stays open until you close it, and the bridge gets no `AGENT_TURN`.

A run started in that game plays your seat, also after a load while it goes on. After you stop the run, the next popup stays open. An MCP client with no run can still play a turn.

## Record

- [design/architecture.md](../../design/architecture.md#player-list): remove the paragraph on the fallback, and say when an MCP client's seat comes off the list.
- [design/core/mod/lines.md](../../design/core/mod/lines.md#turn-events): the rule that picks agent players.
- [design/core/mod/README.md](../../design/core/mod/README.md#popups): when the core mod closes popups in single player.
- [design/core/bridge/connect-and-load.md](../../design/core/bridge/connect-and-load.md): what the bridge does before a resync while a run goes on.
- [design/core/mcp-server/README.md](../../design/core/mcp-server/README.md): how an MCP client gets your seat.
