# Phase 3: done MCP steps

The done steps of [phase 3](../README.md) that give an outside agent what it needs to reach the bridge's MCP server.

## MCP configuration formats

Pull request: feat(core): give the MCP configuration in more formats.

It gave the MCP configuration in each file type and shape that MCP clients read. The status lists the file types, JSON, then TOML, then YAML, and each file type lists its shapes with the clients that read each one. A shape is named for its keys, never for a client.

- The client survey is in [findings/mcp-client-configs.md](../../../findings/mcp-client-configs.md). It is unconfirmed, because no client but Claude Code was tried against the bridge, and this step tried none.
- The file types, the shapes, their order, and their decisions are in [design/core/mcp-server/configuration.md](../../../design/core/mcp-server/configuration.md).
- The MCP server's design passed the file length limit, so the step split it into [design/core/mcp-server/](../../../design/core/mcp-server/README.md), with the tools, the transports, and the configuration.
- The step planned how each front end shows the file types and shapes, in the [console main menu](console-screens.md#console-main-menu) and [window main menu](window-screens.md#window-main-menu) steps.
- New tests cover each shape's text for a URL, the order of the file types and shapes, and a client named for each shape. The `.mcp.json` test now checks the first JSON shape.
