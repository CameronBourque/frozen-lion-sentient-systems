# Core

Core is the core mod and the bridge. The core mod is the in-game Lua, and the bridge is the external TypeScript program. They ship together with one shared version. A model reads the game and acts in it only through core (see [../architecture/README.md](../architecture/README.md#core-boundary)).

| File | Covers |
| --- | --- |
| [mod/](mod/README.md) | The core mod: turn events, the state serializer, the action API, checkpoint IDs, and Civilopedia lookup |
| [bridge/](bridge/README.md) | The bridge: tuner client, tagged lines, resync, version check, the readers, model client, logs, config file, file handling, and toolchain |
| [mcp-server/](mcp-server/README.md) | How the bridge serves its tools over MCP: the tools, the transports, and the client configuration |
| [model-client.md](bridge/model-client.md) | How the bridge calls a model through one interface over every provider |
| [picker/](picker/README.md) | How you pick the run mode, provider, model, and effort when the bridge starts, where the model's price comes from, and the setup choices that the picker and the window's form both offer |
| [run-modes/](run-modes/README.md) | How agents reach a model: an API key, a subscription token, or an agent SDK, and later a CLI, with the ChatGPT plan's sign-in and the Claude Agent SDK runner |
| [bridge-window/](bridge-window/README.md) | How the bridge window and the console drive the bridge through one control layer: the Tauri app, the control API, setup, runs, limits, and the window's page |
| [logs.md](bridge/logs.md) | The bridge's log records, levels, and log files |
| [settings.md](bridge/settings.md) | The bridge's config file |
| [files.md](bridge/files.md) | How the bridge handles files themselves: YAML parsing and whole-file writes |
| [toolchain.md](bridge/toolchain.md) | How the bridge is built, checked, and released, and the tool reference workflow |

Code: [packages/core/](../../../packages/core/README.md).
