# MCP client formats

Give the MCP configuration in the format of each MCP client a user may run, so the front ends can switch between them. Part of [phase 3](README.md).

## Tasks

1. **Formats.** Add a row to the formats table in `src/mcp/configuration.ts` for each MCP client whose settings differ from Claude Code's, such as Codex's TOML.

   Take each format from the client's own docs, and link them in the design. Commit: `feat(core): give the MCP configuration for more clients`.

## Done when

Tests cover each format's text for a URL. In a running game, an MCP client other than Claude Code connects with its configuration from the status, moves a unit, and ends the turn.

## Record

- [design/core/mcp-server.md](../../design/core/mcp-server.md): the formats, and the docs each one comes from.
