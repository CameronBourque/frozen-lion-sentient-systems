# MCP transports

How clients reach the [MCP server](README.md): the agent loop in process, and outside clients over local HTTP while the connection is MCP.

- **In process.** The agent loop connects to the server through the SDK's `InMemoryTransport`, so the loop needs no port.

  `connectClient(server)` in `src/mcp/in-process.ts` links a client to a server, and closing the client closes the server's side too. The tool reference script and the tests connect the same way.

  `toolDefinitions(client)` lists the server's tools as the [model client](../bridge/model-client.md)'s tool definitions, each with its name, description, and input schema. The schemas are already JSON Schema, so they pass through as they are.
- **Over HTTP.** While the [connection](../bridge-window/control/session.md#connection) is MCP, `src/mcp/http.ts` also serves the server over Streamable HTTP at `http://127.0.0.1:<mcpPort>/mcp`, for Claude Code and the MCP Inspector. **MCP** on the bridge's **Main menu** chooses that connection, and `mcpPort` is in the [config file](../bridge/settings.md).

  The control layer starts the server when the connection becomes MCP, and closes it when the connection leaves MCP or the bridge exits. Its state is in the status, as the [MCP server state](../bridge-window/control/session.md#mcp-server-state) says.

  With this connection the client plays the turns, so the agent loop is off, as [turn-loop/](../../agents/turn-loop/turn-signal.md) says.

  The SDK's handler builds a server for each request, so a server holds no state between calls. The bridge keeps its one tuner connection and its console logs, and every client shares them.
- **Local only.** The HTTP server listens on `127.0.0.1`, so no other machine reaches it. The Host and Origin checks from `@modelcontextprotocol/node` refuse any other host name or web origin with a `403`, so a web page can't reach the tools through DNS rebinding. Any path but `/mcp` gets a `404`.
- **Taken port.** If the port is taken, the bridge logs `mcp_failed` as a warning, the status shows the server as `failed` with the reason, and the rest of the bridge runs on. A failed request logs `mcp_request_failed`.

## Decisions

| Decision | Reason |
| --- | --- |
| The agent loop reaches the server through the in-memory transport | The loop runs in the bridge, so it needs no port, and it calls the same tools as an outside client |
| Outside clients reach the server over Streamable HTTP, not stdio | The game takes one tuner client at a time ([protocol.md](../../../findings/tuner/protocol.md)). A stdio server would be a second bridge that Claude Code starts and stops. Over HTTP, the bridge you start keeps the tuner connection and its console logs |
| A taken port shows in the status as `failed`, and the bridge runs on without HTTP | The tuner connection and the logs still work. The reason names the port to change, and the front end shows it where the user chose MCP |
| The HTTP server runs only while the connection is MCP | A port stays open only while a client is meant to use it. The built-in agent reaches the tools in process, so it needs no port |
