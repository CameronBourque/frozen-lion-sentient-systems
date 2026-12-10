# MCP configuration formats

Give the MCP configuration in each file format that MCP clients read, so the front ends can switch between them. Part of [phase 3](README.md).

## Tasks

1. **Formats.** Add a row to the formats table in `src/mcp/configuration.ts` for each file format that MCP clients read beside JSON, such as TOML. Name each row for its file type, not for a client.

   Take each format's shape from the docs of a client that reads it, and link them in the design. Commit: `feat(core): give the MCP configuration in more formats`.

## Done when

Tests cover each format's text for a URL. In a running game, an MCP client that reads a format other than JSON connects with its configuration from the status, moves a unit, and ends the turn.

## Record

- [design/core/mcp-server.md](../../design/core/mcp-server.md): the formats, and the docs each one comes from.
