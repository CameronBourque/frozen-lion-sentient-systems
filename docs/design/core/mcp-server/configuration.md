# MCP configuration

The text a user pastes into an MCP client's settings to reach the [MCP server](README.md) over [HTTP](transports.md), in each file type and shape that clients read.

`mcpConfigurations(url)` in `src/mcp/configuration.ts` gives the text. It has an entry for each shape that clients read, with its `fileType` (`json`, `toml`, or `yaml`), its `shape`, its `clients`, and its `text`.

- **Shapes.** A shape is the file's layout for one server: the top-level key, the key that holds the URL, and the `type` value, such as `mcpServers, type "http"`. Clients that read the same file type often read shapes that don't work with each other, as [findings/mcp-client-configs.md](../../../findings/mcp-client-configs.md#results) shows.
- **Order.** The shapes are rows of one table, grouped by file type in the order a front end lists them: JSON, then TOML, then YAML. Within a file type, the shape that the most clients read comes first.
- **Status.** While the server serves, the [status](../bridge-window/control/session.md#mcp-server-state) holds them, so both front ends show the same text.
- **`.mcp.json`.** The first row is JSON, with the server's entry under `mcpServers`, named by `SERVER_NAME`. A test checks that the repo's `.mcp.json` matches it at the default `mcpPort`.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge writes each client's configuration, and the status holds it | The server knows its own URL and name, so the text can't name a port it doesn't serve. Both front ends show and copy the same text, so neither builds it |
| The configurations are a list of shapes, each with its file type | Clients read different file types, and within one file type, different shapes. Text in the wrong shape fails with no reason the user can see. A new shape is a new row, and no front end or status field changes |
| A front end picks the file type first, then the shape | A user knows which file type their client reads before they know its shape. Most file types have one shape, so most users never see the second choice |
| Every shape a client reads gets a row, not only the common ones | No client is tested against the bridge, so a user is the first to try a shape. A row costs one line of the table, and a missing shape leaves its clients with nothing to paste |
| A shape is named for its keys, and lists the clients that read it | Many clients read the same shape, and new clients keep coming. The keys name a shape without tying it to one client, and the list lets a user find their client. A new client that reads a shape is one more name in its list |
