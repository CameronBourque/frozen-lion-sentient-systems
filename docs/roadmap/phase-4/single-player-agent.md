# Single-player agent

Name the agent in single player when a run starts, so that core leaves your game alone when you play it yourself. Part of [phase 4](README.md).

With no [player list](../../design/architecture.md#player-list), core takes every human player as an agent player. It closes your popups in a game that no agent plays, and a run takes your seat.

## Tasks

The rules for the [seat claim](../../design/architecture.md#seat-claim) are in architecture.md.

1. **Open leader screens.** Core remembers an AI's open statement only when it is for an agent player, and no game call returns it later. Remember the statements to every human player. Close goodbyes and print `AGENT_SESSION` only for an agent player, as now.

   Add Lua tests for a statement that opens before the player becomes an agent player. Commit: `fix(core): remember leader screens that open before an agent plays`.
2. **Core.** Add one function that sets or clears the seat claim. Make `IsAgentPlayer` read the list if there is one, and the claim if there is none. Keep the fallback to the human players until the last task.

   When the claim makes your seat an agent's, close the open popups and goodbyes, and turn off the tech, civic, and boost popups. Turn those popups on again when the claim is cleared.

   Commit: `feat(core): let the bridge name the single-player agent`.
3. **Runs.** Set the claim before the resync when a run starts, and clear it once the run has stopped. On each connect, set it if a run goes on and clear it if none does, before the resync.

   Commit: `feat(core): name the single-player agent when a run starts`.
4. **MCP client.** Set the claim before each action of an outside MCP client, and never for a read. Clear it when the connection leaves MCP and when the bridge exits.

   Commit: `feat(core): name the single-player agent for an MCP client`.
5. **Fallback.** With no list and no claim, count no player as an agent player. Change the Lua tests that rely on a human player with no list. Commit: `fix(core): leave your popups open when no agent plays`.

## Done when

With only the core mod on, you play five turns of a single-player game with no run. Each popup stays open until you close it, and the bridge gets no `AGENT_TURN`.

A run started in that game plays your seat, also after a load while it goes on. A run started while a leader screen waits for an answer reads the AI's statement and answers it.

After you stop the run, the next popup stays open, and so does the next tech popup. The same holds after you end the bridge's process during a run and start the bridge again with no run.

An MCP client with no run can still play a turn. Its reads leave your popups open, and so does the game once you leave the MCP connection.

## Record

- [design/architecture.md](../../design/architecture.md#player-list): remove the paragraph on the fallback.
- [design/core/mod/lines.md](../../design/core/mod/lines.md#turn-events): the rule that picks agent players, and the statements that core remembers.
- [design/core/mod/README.md](../../design/core/mod/README.md#popups): when the core mod closes popups in single player.
- [design/core/bridge/connect-and-load.md](../../design/core/bridge/connect-and-load.md): how each connect sets or clears the claim before the resync.
- [design/core/mcp-server/README.md](../../design/core/mcp-server/README.md): when an MCP client's action claims your seat, and when the claim is cleared.
