# Connection

Let the user pick the built-in agent or MCP while the bridge runs, with the MCP server on only for MCP. Part of [phase 3](README.md).

## Tasks

1. **Connection.** Add the connection to the session: none yet, the built-in agent, or MCP, with `connect(kind)` and `toMainMenu()` in the control layer.

   Both refuse while a run plays or is paused. The setup and runs act only for the built-in agent. Commit: `feat(core): choose the connection in the control layer`.
2. **MCP server.** Start the server in `src/mcp/http.ts` when MCP is chosen, and close it when the connection changes.

   The status gives the server's state: off, serving, or failed with the reason, such as a taken port. The game link already says whether the tools can reach a game, since the server can't tell whether a client is still connected. Commit: `feat(core): serve MCP only while the connection is MCP`.
3. **MCP configuration.** Add the JSON that an agent pastes into its MCP settings to the status, with the server's address. Commit: `feat(core): give the MCP configuration in the status`.

## Done when

Tests cover each switch, a refused switch during a run, and the server's state as the connection switches and when its port is taken. In a running game, Claude Code connects with the configuration from the status, moves a unit, and ends the turn.

## Record

- [design/core/bridge-window/control/session.md](../../design/core/bridge-window/control/session.md#connection), [design/core/bridge-window/control/README.md](../../design/core/bridge-window/control/README.md#calls), and [design/core/bridge-window/control/actions.md](../../design/core/bridge-window/control/actions.md): the connection, its calls, and its actions.
- [design/core/mcp-server.md](../../design/core/mcp-server.md): the server's lifetime and state.
- [design/agents/turn-loop/turn-signal.md](../../design/agents/turn-loop/turn-signal.md): MCP turns the agent loop off.
- [glossary/core.md](../../glossary/core.md): add **Connection** and the bridge's **Main menu**.
