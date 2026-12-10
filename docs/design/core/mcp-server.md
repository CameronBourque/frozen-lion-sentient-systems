# MCP server

How the bridge serves its tools over MCP: one server, reached in process by the agent loop and over local HTTP by outside clients. Part of the [bridge](bridge.md).

`createServer(context)` in `src/mcp/server.ts` builds the server with `@modelcontextprotocol/server`, the v2 MCP SDK. The server's name is `sentient-systems`, and its version is the bridge's. The context holds the tuner client, the player source, and the memory source.

- **Player.** Every tool acts for the player that the context's `player` function returns. No tool takes a player ID, so a model can't read or act for another civ.

  Over HTTP, `localPlayer(client)` in `src/mcp/player.ts` asks the game for `Game.GetLocalPlayer()` on each call, so a load of another save needs nothing more.

  In single player the agent plays the human slot, as [slot-type.md](../agents/slot-type.md) says. For agents in computer slots, the agent loop builds one in-process server per agent, each with a source that returns that agent's player.
- **State tools.** `src/mcp/state-tools.ts` registers `get_state`, `get_choices`, `get_placement`, `get_tech_tree`, `get_civic_tree`, `get_governor_tree`, `get_trade_routes`, `get_great_work_moves`, `search_civilopedia`, and `read_civilopedia`.

  `get_choices` takes an optional `cityID`, which lists only that city in `production` and `purchases`.

  `get_trade_routes` and `get_great_work_moves` read one city's routes or one work's moves, which are too large for the state. Their schemas are in `src/state/city-routes.ts` and `src/state/great-work-moves.ts`.

  `read_civilopedia` opens a page by `pageID`, lists a section's pages by `sectionID`, or lists the sections with neither.

  Each call is logged at the `decisions` level as a `read` record with the tool, its fields, whether it worked, and the bytes of its result.
- **Results.** `src/mcp/results.ts` returns a read as compact JSON text. A failed read, or a missing player, is a result marked `isError` with the error text, not a protocol error, so the model reads why.

  While the bridge isn't connected to the game, every tool answers at once that it isn't. A request would otherwise wait for the game's handshake, and the tool would never answer.

  Each tool's description names the fields whose meaning the JSON doesn't show, because the schemas' `.describe()` notes don't reach the model.
- **Action tools.** There is one tool per verb of the [action API](mod/actions/README.md), such as `move_unit`, `set_production`, and `end_turn`.

  Each area has its own file, such as `src/mcp/unit-tools.ts`, `src/mcp/city-tools.ts`, and `src/mcp/turn-tools.ts`. Each goes through `registerAction` in `src/mcp/action.ts`, so a field that every action has is added in one place.

  Every action tool requires `reason`, one sentence of at most 200 characters, first in its schema so a model gives it before the action's fields.

  `registerAction` adds it, and logs each action at the `decisions` level as an `action` record with the tool, the player, the reason, the fields, and the result.

  A success returns the records the action changed and the blockers after it, as [changes.md](mod/actions/changes.md#tool-result) says. `end_turn`, which opens no watch, returns "The game took the request." A failed action returns its reason as a result marked `isError`.
  `unit_action` takes every order of the action API's `UnitOrder`, and its description lists them from one table, which TypeScript checks against the type. The core mod checks that an order has the fields it needs.

  An action with an optional tile, such as `unit_action` and `set_production`, refuses `x` without `y` through `optionalTile`.
- **Memory tools.** `src/mcp/memory-tools.ts` registers `update_plan`, `add_journal_entry`, `record_decision`, and `record_result`, which write the player's [memory files](../memory.md#files-on-disk) in the folder that the context's `memory` function returns. Phase 4 can return a restored snapshot's folder from it.

  `add_journal_entry` and `record_decision` ask the game for `Game.GetCurrentGameTurn()` and file what they write under that turn. The plan is capped at 2000 characters, an entry at 1000, and a decision, its reason, and its result at 300 each, because every turn's prompt holds them.

  They change no game, so they don't go through `registerAction`. Each call is logged at the `decisions` level as a `plan`, `journal`, `decision`, or `decision_result` record. A file the bridge can't write fails the tool with the reason, not the bridge.
- **In process.** The agent loop connects to the server through the SDK's `InMemoryTransport`, so the loop needs no port.

  `connectClient(server)` in `src/mcp/in-process.ts` links a client to a server, and closing the client closes the server's side too. The tool reference script and the tests connect the same way.

  `toolDefinitions(client)` lists the server's tools as the [model client](model-client.md)'s tool definitions, each with its name, description, and input schema. The schemas are already JSON Schema, so they pass through as they are.
- **Over HTTP.** While the [connection](bridge-window/control/session.md#connection) is MCP, `src/mcp/http.ts` also serves the server over Streamable HTTP at `http://127.0.0.1:<mcpPort>/mcp`, for Claude Code and the MCP Inspector. `npm run mcp` starts the bridge with that connection, and `mcpPort` is in the [config file](settings.md).

  The control layer starts the server when the connection becomes MCP, and closes it when the connection leaves MCP or the bridge exits. Its state is in the status, as the [MCP server state](bridge-window/control/session.md#mcp-server-state) says.

  With this connection the client plays the turns, so the agent loop is off, as [turn-loop/](../agents/turn-loop/turn-signal.md) says.

  The SDK's handler builds a server for each request, so a server holds no state between calls. The bridge keeps its one tuner connection and its console logs, and every client shares them.
- **Configuration.** `mcpConfigurations(url)` in `src/mcp/configuration.ts` gives the text that a user pastes into an MCP client's settings. It has an entry for each shape that clients read, with its `fileType` (`json`, `toml`, or `yaml`), its `shape`, its `clients`, and its `text`.

  A shape is the file's layout for one server: the top-level key, the key that holds the URL, and the `type` value, such as `mcpServers, type "http"`. Clients that read the same file type often read shapes that don't work with each other, as [findings/mcp-client-configs.md](../../findings/mcp-client-configs.md#results) shows.

  The shapes are rows of one table, grouped by file type in the order a front end lists them: JSON, then TOML, then YAML. Within a file type, the shape that the most clients read comes first.

  While the server serves, the [status](bridge-window/control/session.md#mcp-server-state) holds them, so both front ends show the same text.

  The first row is JSON, with the server's entry under `mcpServers`, named by `SERVER_NAME`. A test checks that the repo's `.mcp.json` matches it at the default `mcpPort`.
- **Local only.** The HTTP server listens on `127.0.0.1`, so no other machine reaches it. The Host and Origin checks from `@modelcontextprotocol/node` refuse any other host name or web origin with a `403`, so a web page can't reach the tools through DNS rebinding. Any path but `/mcp` gets a `404`.
- **Taken port.** If the port is taken, the bridge logs `mcp_failed` as a warning, the status shows the server as `failed` with the reason, and the rest of the bridge runs on. A failed request logs `mcp_request_failed`.

## Decisions

| Decision | Reason |
| --- | --- |
| The agent loop reaches the server through the in-memory transport | The loop runs in the bridge, so it needs no port, and it calls the same tools as an outside client |
| Outside clients reach the server over Streamable HTTP, not stdio | The game takes one tuner client at a time ([protocol.md](../../findings/tuner/protocol.md)). A stdio server would be a second bridge that Claude Code starts and stops. Over HTTP, the bridge you start keeps the tuner connection and its console logs |
| The v2 MCP SDK, with its Node adapter | The v2 server package depends only on `zod`. The adapter turns `node:http` requests into the web requests the SDK reads, and has the localhost Host and Origin checks |
| The server, not each tool, holds the player | A model can't name another player, and the calls cost no tokens for a player ID. An agent per computer slot gets its own server with the same tools |
| Separate Civilopedia tools for search and open: `search_civilopedia` and `read_civilopedia` | One tool with four modes chosen by its fields lets a model mix them, such as a query with a page ID. Search and open-by-ID are two ideas a model tells apart |
| Results are compact JSON text, with field notes in the descriptions | An `outputSchema` may not reach the model, and the state's schema would add several KB a turn. The Claude Code gate found two notes missing, the map's axes and the turn. See [claude-code-gate.md](../../findings/agent-runs/claude-code-gate.md) |
| Each read is logged with the bytes it returned | Every read stays in the turn's conversation and is sent again with each later call, so a log shows how often the agent reads and what each read costs. The [MVP gate run](../../findings/agent-runs/mvp-gate/README.md) couldn't tell how often the agent read the state |
| One action tool per verb, with set and queue in one tool | Each tool's schema holds only its own fields, so a model can't mix the fields of two actions. The tools cost more tokens in the tool list than one tool per area would |
| `reason` is first in every action's schema, with a 200 character cap | A model writes the fields in schema order, so it gives the reason before it picks the action's fields. The narrator panel shows one sentence, as [narration-and-messaging.md](../agents/narration-and-messaging.md) says |
| An action's success returns what it changed | The game finishes some actions after the call returns, such as a move, so the result waits for the effect. The model doesn't read the whole state again to see it. See [changes.md](mod/actions/changes.md) |
| A taken port shows in the status as `failed`, and the bridge runs on without HTTP | The tuner connection and the logs still work. The reason names the port to change, and the front end shows it where the user chose MCP |
| The bridge writes each client's configuration, and the status holds it | The server knows its own URL and name, so the text can't name a port it doesn't serve. Both front ends show and copy the same text, so neither builds it |
| The configurations are a list of shapes, each with its file type | Clients read different file types, and within one file type, different shapes. Text in the wrong shape fails with no reason the user can see. A new shape is a new row, and no front end or status field changes |
| A front end picks the file type first, then the shape | A user knows which file type their client reads before they know its shape. Most file types have one shape, so most users never see the second choice |
| Every shape a client reads gets a row, not only the common ones | No client is tested against the bridge, so a user is the first to try a shape. A row costs one line of the table, and a missing shape leaves its clients with nothing to paste |
| A shape is named for its keys, and lists the clients that read it | Many clients read the same shape, and new clients keep coming. The keys name a shape without tying it to one client, and the list lets a user find their client. A new client that reads a shape is one more name in its list |
| The HTTP server runs only while the connection is MCP | A port stays open only while a client is meant to use it. The built-in agent reaches the tools in process, so it needs no port |
