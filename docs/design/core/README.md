# Core

Core is the core mod and the bridge. The core mod is the in-game Lua, and the bridge is the external TypeScript program. They ship together with one shared version. Core is the only code that talks to the game (see [../architecture.md](../architecture.md#core-boundary)).

| File | Covers |
| --- | --- |
| [mod/](mod/README.md) | The core mod: turn events, the state serializer, the action API, checkpoint IDs, and Civilopedia lookup |
| [bridge.md](bridge.md) | The bridge: tuner client, tagged lines, resync, version check, MCP server, model client, memory store |
| [mcp-server.md](mcp-server.md) | How the bridge serves its tools over MCP, in process and over local HTTP |
| [model-client.md](model-client.md) | How the bridge calls a model through one interface over every provider |
| [picker.md](picker.md) | How you pick the run mode, provider, model, and effort when the bridge starts, and where the model's price comes from |
| [setup-module.md](setup-module.md) | How the bridge lists the setup choices that the picker and the window's form both offer |
| [run-modes.md](run-modes.md) | How agents reach a model: an API key, a subscription token, or an agent SDK, and later a CLI |
| [anthropic-agent-sdk-runner.md](anthropic-agent-sdk-runner.md) | How Anthropic agents play through the Claude Agent SDK: the `query()` options, the sign-in menu, and the flag |
| [subscription-token.md](subscription-token.md) | How agents play on a ChatGPT plan: the browser sign-in, the token refresh, and the plan calls |
| [bridge-window/](bridge-window/README.md) | How the bridge window and the console drive the bridge through one control layer: the Tauri app, the control API, setup, runs, limits, and the status view |
| [logs.md](logs.md) | The bridge's log records, levels, and log files |
| [settings.md](settings.md) | The bridge's config file |
| [files.md](files.md) | How the bridge handles files themselves: YAML parsing and whole-file writes |
| [toolchain.md](toolchain.md) | How the bridge is built, checked, and released, and the tool reference workflow |

Code: [packages/core/](../../../packages/core/README.md).
