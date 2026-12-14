# Window main menu

Let the window choose the built-in agent or MCP, and show the MCP configuration. Part of [phase 3](README.md).

## Tasks

1. **Main menu.** The window opens on the **Main menu** at every launch, with **Built-in agent** and **MCP** buttons. Commit: `feat(core): add the bridge window main menu`.
2. **Connection frame.** The sidebar's first frame shows the connection and a switch to the other one, which follows the connect action, so it is off with "A run plays" during a run. Commit: `feat(core): switch the connection from the bridge window sidebar`.
3. **MCP configuration.** For MCP, the sidebar shows the configuration from the status with **Copy** in place of the **Setup** and **Limits** frames.

   The configuration has a tab for each file type, starting on JSON, and a list of shapes when the file type has more than one. It lists the clients that read the shown shape.

   The header shows the turn and the game link, with **Stop**, which returns to the **Main menu**. Commit: `feat(core): show the MCP configuration in the bridge window`.

## Done when

In a running game, the window switches to MCP, Claude Code connects with the copied configuration and plays a turn, and the window switches back to the built-in agent with **Start** off until there is a setup.

## Record

- [design/core/bridge-window/page/screens.md](../../design/core/bridge-window/page/screens.md): the **Main menu** and the MCP screen.
- [design/core/bridge-window/page/header.md](../../design/core/bridge-window/page/header.md): the header for MCP.
- [design/core/bridge-window/page/frames.md](../../design/core/bridge-window/page/frames.md): the **Connection** frame and the MCP configuration.
