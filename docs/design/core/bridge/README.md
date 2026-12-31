# Bridge

The bridge is one TypeScript program that connects to the game over FireTuner, runs the agent loop through an MCP server, calls the model, and stores agent memory. It ships as a single executable.

| File | Covers |
| --- | --- |
| [tuner-client.md](tuner-client.md) | The FireTuner client: its layers, the marker wrapper, the request queue, and the state list |
| [game-client.md](game-client.md) | How the rest of the bridge reaches the game: reads, printed lines, the game check, and the failure text |
| [connect-and-load.md](connect-and-load.md) | What the bridge does with the core mod's lines: tagged lines, resync and version check on connect, and the load reset |
| [reads.md](reads.md) | The stash reader, and the readers of the state, the choices, the trees, and placement |
| [model-client.md](model-client.md) | How the bridge calls a model through one interface over every provider |
| [logs.md](logs.md) | The bridge's log records, levels, and log files |
| [log-cleanup.md](log-cleanup.md) | How the bridge deletes the logs of unsaved play when a new game starts, and which logs always stay |
| [settings.md](settings.md) | The bridge's config file |
| [files.md](files.md) | How the bridge handles files themselves: YAML parsing and whole-file writes |
| [toolchain.md](toolchain.md) | How the bridge is built, checked, and released, and the tool reference workflow |

## Parts

- **Tuner client.** It connects to the game's FireTuner socket, runs Lua, and reads console output. See [tuner-client.md](tuner-client.md).
- **Game client.** It wraps the tuner client for the rest of the bridge, reads the core mod's JSON, and explains a failed call. See [game-client.md](game-client.md).
- **Lines and connect.** It turns the core mod's tagged lines into events, resyncs and checks the version on each connect, and resets on each load. See [connect-and-load.md](connect-and-load.md).
- **Readers.** They read the state, the choices, the trees, and placement through the stash reader. See [reads.md](reads.md).
- **MCP server.** It serves the action API and lookup as tools. See [mcp-server/](../mcp-server/README.md).
- **Model client.** It calls the configured provider through one interface, the Vercel AI SDK, so any provider works. See [model-client.md](model-client.md). The [run mode](../run-modes/README.md) decides whether it uses an API key or a plan's token, or whether a provider's agent SDK or CLI runs the turn instead.
- **Memory store.** It reads and writes each agent's memory files and snapshots them under each save's checkpoint ID. See [memory.md](../../memory.md).

The agent and advisor features are modules in the same codebase, not plugins. The logs are in [logs.md](logs.md), the config file is in [settings.md](settings.md), and the build and the tools that work on the code are in [toolchain.md](toolchain.md).

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge is one TypeScript program, with no plugin system | TypeScript has the reference MCP SDK and builds a single executable. Two consumers do not justify plugins |
| A schema that several files share lives in `src/schemas.ts`, a log event's fields in `src/log-events.ts`, and the text for a schema issue in `src/errors.ts` | One definition per shape or message, so a change can't miss a copy. The rest of each schema stays in its own file |
