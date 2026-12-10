# MCP configuration formats

Give the MCP configuration in each file type and shape that MCP clients read, so the front ends can switch between them. Part of [phase 3](README.md).

## Tasks

1. **Shapes.** Make each entry of `mcpConfigurations(url)` a file type with its shapes, each shape with its `clients`, in place of one text for each format, as [design/core/mcp-server/configuration.md](../../design/core/mcp-server/configuration.md) says.

   Add a row to the table in `src/mcp/configuration.ts` for each shape in [findings/mcp-client-configs.md](../../findings/mcp-client-configs.md#results), with the clients that read it. Commit: `feat(core): give the MCP configuration in more formats`.

## Done when

Tests cover each shape's text for a URL, and the order of the file types and shapes. No client is tested in a running game in this step, so the formats stay unconfirmed in [findings/mcp-client-configs.md](../../findings/mcp-client-configs.md).

## Record

- [design/core/mcp-server/configuration.md](../../design/core/mcp-server/configuration.md): the shapes, with a link to the finding they come from.
