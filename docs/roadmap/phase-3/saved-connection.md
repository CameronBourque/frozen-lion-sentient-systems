# Saved connection

Remember the last connection, so a launch opens where the user left off, and show the **Main menu** only when no connection is saved. Part of [phase 3](README.md).

## Tasks

1. **Saved connection.** A `connection` setting in the config file, blank by default, holds `agent` or `mcp`. Each choice of a connection saves it, keeping the file's comments, and a save that fails warns and still switches. A return to the **Main menu** keeps the saved one.

   The launch chooses the saved connection before a front end attaches, so the window's first status shows the run's screen, the built-in agent applies its [saved setup](../../design/core/bridge-window/launch.md#saved-setup), and MCP starts its server.

   With none saved, the launch chooses none, and the window shows the **Main menu**. `--mcp` still chooses MCP in the console. Commit: `feat(core): remember the last connection`.
2. **Main menu button.** The window's **Connection** frame gets a **Main menu** button beside the switch, which posts `POST /main-menu` and follows the `main-menu` action. Commit: `feat(core): return to the main menu from the bridge window`.
3. **No MCP Stop.** The header's run buttons hide with MCP, so the frame's **Main menu** is the one way back, and the failed MCP server says to go back to the **Main menu**. Commit: `feat(core): leave MCP from the connection frame only`.

## Done when

A first launch with no connection saved shows the **Main menu**. After the built-in agent is chosen, the next launch opens on the run's screen with the saved setup applied and **Start** on, and nothing plays until **Start**. After MCP is chosen, the next launch serves the MCP tools at once.

The **Main menu** button returns to the **Main menu** in each connection, and is off while a run plays.

## Record

- [design/core/bridge-window/control/session.md](../../design/core/bridge-window/control/session.md#connection): the saved connection, and the launch that chooses it.
- [design/core/bridge-window/launch.md](../../design/core/bridge-window/launch.md): the connection at launch, and the saved setup at it.
- [design/core/bridge-window/page/screens.md](../../design/core/bridge-window/page/screens.md): the **Main menu** at the first launch only, in place of the decision to show it at every launch.
- [design/core/bridge-window/page/frames.md](../../design/core/bridge-window/page/frames.md): the **Main menu** button.
- [design/core/bridge-window/page/header.md](../../design/core/bridge-window/page/header.md): no run buttons with MCP.
- [design/core/bridge/settings.md](../../design/core/bridge/settings.md): the `connection` setting.
