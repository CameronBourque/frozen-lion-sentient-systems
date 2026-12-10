# MCP client configurations

Status: unconfirmed. Read from each client's docs, and no client was tested against the bridge. The file type and the shape of a remote HTTP server's entry differ from client to client, and four JSON shapes don't work with each other.

The bridge's MCP server is one streamable HTTP endpoint on `127.0.0.1` with no sign-in, so this finding covers only that kind of entry. [design/core/mcp-server/configuration.md](../design/core/mcp-server/configuration.md) says how the bridge gives the text.

## Questions

1. Does Cline read an entry with `type: "http"`, or only `"streamableHttp"`?
2. Does Windsurf read an entry that has `url` and an extra `type` key?
3. Does Claude Desktop read a `url` entry in `claude_desktop_config.json`?
4. Does Zed use streamable HTTP for a `url` entry, and does it ask for OAuth when the server has none?

## What we know now

- **JSON, `mcpServers` with `type` and `url`.** The entry is `"mcpServers": { "<name>": { "type": "http", "url": "<url>" } }`.
  - Claude Code reads it from `.mcp.json` at the project root, or from `~/.claude.json`. It needs `type`, and it reads an entry with `url` and no `type` as a stdio server. It also takes `"streamable-http"` as `type`. Source: [Claude Code MCP docs](https://code.claude.com/docs/en/mcp).
  - VS Code's Copilot agent reads it from `.mcp.json` at the workspace root, or from `~/.copilot/mcp-config.json`. Its `type` is `stdio`, `http`, or `sse`. Source: [VS Code MCP configuration reference](https://code.visualstudio.com/docs/copilot/reference/mcp-configuration).
  - Cursor reads it from `mcp.json`. `type` is optional, and with only `url` it tries streamable HTTP first. Its CLI, `cursor-agent`, drops the whole file when an entry's `type` is `"streamable-http"`, so `"http"` is the value both read. Source: [Cursor MCP docs](https://cursor.com/docs/mcp), and a [Cursor forum report](https://forum.cursor.com/t/cursor-agent-mcp-list-silently-drops-entire-mcp-json-when-any-entry-has-type-streamable-http-works-in-ide/158521).
- **JSON, `mcpServers` with the URL under another key.** These clients use the `mcpServers` key but name the URL or the transport their own way:
  - Windsurf reads `~/.codeium/windsurf/mcp_config.json`, with the URL in `serverUrl` or `url`. Source: [Windsurf MCP docs](https://docs.windsurf.com/plugins/cascade/mcp).
  - Gemini CLI reads `~/.gemini/settings.json` or `.gemini/settings.json`, with the URL in `httpUrl`. In `url`, it reads the URL as an SSE endpoint. Source: [Gemini CLI MCP docs at `47337ee`](https://github.com/google-gemini/gemini-cli/blob/47337ee168e88a99efc7a3f88fefcb539156d9e6/docs/tools/mcp-server.md).
  - Cline reads `cline_mcp_settings.json`, with `"type": "streamableHttp"` and `url`. With no `type`, it uses SSE. Source: [Cline MCP docs](https://docs.cline.bot/mcp/configuring-mcp-servers).
- **JSON, `servers`.** VS Code's older editor format reads `.vscode/mcp.json` and the profile's `mcp.json`, with `"servers": { "<name>": { "type": "http", "url": "<url>" } }`. The docs mark it deprecated, with removal in 2027-02. Source: [VS Code MCP configuration reference](https://code.visualstudio.com/docs/copilot/reference/mcp-configuration).
- **JSON, other top-level keys.** opencode reads `opencode.jsonc`, with `"mcp": { "servers": { "<name>": { "type": "remote", "url": "<url>" } } }`. A remote server uses OAuth unless the entry sets `"oauth": false`. Source: [opencode MCP docs](https://opencode.ai/docs/mcp-servers/).

  Zed reads its settings file, with `"context_servers": { "<name>": { "url": "<url>" } }`. Source: [Zed MCP docs](https://zed.dev/docs/ai/mcp).
- **TOML.** Codex CLI reads `~/.codex/config.toml`, or `.codex/config.toml` in a trusted project, with a table for each server:

  ```toml
  [mcp_servers.<name>]
  url = "<url>"
  ```

  An entry with `url` is a streamable HTTP server. Source: [Codex MCP docs](https://learn.chatgpt.com/docs/extend/mcp?surface=cli).
- **YAML.** The two YAML clients use shapes that don't work with each other:
  - Continue reads a list under `mcpServers`, each item with `name`, `type: streamable-http`, and `url`. It also reads JSON files in the `mcpServers` shape from `.continue/mcpServers/`. Source: [Continue MCP docs](https://docs.continue.dev/customize/deep-dives/mcp).
  - Goose reads `config.yaml`, with a map under `extensions`, each entry with `name`, `type: streamable_http`, `enabled: true`, and `uri`. Source: [Goose extensions docs](https://goose-docs.ai/docs/getting-started/using-extensions).
- **No file.** Claude Desktop adds a remote server as a custom connector in its settings. Anthropic's servers make the connection, so the server must be on the public internet over HTTPS, and a `127.0.0.1` URL can't be one.

  Its docs show only stdio servers in `claude_desktop_config.json`. Source: [custom connectors help article](https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp).

## Method

1. Open each client's MCP docs from the links in [What we know now](#what-we-know-now).
2. Find the example for a remote server over streamable HTTP with no sign-in.
3. Note the file, the file type, the top-level key, the key that holds the URL, and the `type` value.

To confirm a row in a client, paste its text from the bridge's status into the client's file with a game running. Then check that the client lists the bridge's tools and can end a turn.

## Results

The entries fall into these shapes, counted on 2026-12-10:

| File type | Shape | Clients |
| --- | --- | --- |
| JSON | `mcpServers`, `type: "http"`, `url` | Claude Code, VS Code (Copilot agent), Cursor |
| JSON | `mcpServers`, `serverUrl` or `url` | Windsurf |
| JSON | `mcpServers`, `httpUrl` | Gemini CLI |
| JSON | `mcpServers`, `type: "streamableHttp"`, `url` | Cline |
| JSON | `servers`, `type: "http"`, `url` | VS Code (older editor format) |
| JSON | `mcp.servers`, `type: "remote"`, `url` | opencode |
| JSON | `context_servers`, `url` | Zed |
| TOML | `mcp_servers` table, `url` | Codex CLI |
| YAML | `mcpServers` list, `type: streamable-http`, `url` | Continue |
| YAML | `extensions` map, `type: streamable_http`, `uri` | Goose |

Date checked: 2026-12-10, from the client docs only.
