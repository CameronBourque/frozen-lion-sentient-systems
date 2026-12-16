# Console main menu

Let the console choose the built-in agent or MCP, and show the MCP screens. Part of [phase 3](README.md).

## Tasks

1. **Main menu.** The console opens on the **Main menu** when no connection is saved, as the [saved connection](done/launch.md#saved-connection) step says, and on the saved connection's screen otherwise.

   **Built-in agent** with a saved setup goes to the stopped screen, where `e` edits it. Without one, it walks the setup menus, and Esc in the first one returns to the **Main menu**. The launch walks no picker of its own, and `setUpAtLaunch` goes.

   Move `CONNECTIONS` from the app's `ui/src/connections.ts` to the bridge's `src/control/connections.ts`, so both menus read it. Commit: `feat(core): add the console main menu`.
2. **MCP screens.** **MCP** shows **Connection help**, the configuration from the status, starting on JSON. Left and Right pick the file type. When the file type has more than one shape, Down moves to a shape row, where Left and Right pick the shape, and Up goes back.

   The screen lists the clients that read the shown shape.

   Enter, once the user is done, goes on to the log lines with a header of the turn, and a line for each of the summary's links that is down. The footer has `h` for **Connection help**, the scroll keys, and `q`. Commit: `feat(core): show the MCP screens in the console`.
3. **Esc.** Esc on the stopped screen and in MCP returns to the **Main menu**, by the `main-menu` action. While a run plays, Esc does nothing.

   In **Connection help**, Esc goes back one screen: to the **Main menu** when MCP was just chosen, and to the log after `h`. Commit: `feat(core): return to the console main menu with Esc`.
4. **Drop `--mcp`.** The **Main menu** chooses MCP, so remove `--mcp` from `parseArgs` in `src/load-config.ts`, with its warning with `--end-turn-only`. Remove the `mcp` script in `packages/core/bridge/package.json`, and the path that uses the flag in `frontEnd`.

   Move each live check from `--mcp` to **MCP** on the **Main menu**. Commit: `feat(core)!: drop --mcp`.

## Done when

Tests cover each screen's keys, and `--mcp` as an unknown option. In a running game, the console switches to MCP, Claude Code plays a turn with the configuration it shows, and Esc returns to the **Main menu**.

## Record

- [design/core/bridge-window/console/](../../design/core/bridge-window/console/README.md): the screens, the **Main menu**, and the [MCP screens](../../design/core/bridge-window/console/mcp-screens.md).
- [design/core/picker/menus.md](../../design/core/picker/menus.md): the picker only when no setup is applied.
- [design/core/bridge-window/page/](../../design/core/bridge-window/page/README.md): the connections table, the MCP state sentences, and the MCP choice in the bridge.
- [design/core/bridge-window/launch.md](../../design/core/bridge-window/launch.md) and [design/core/bridge-window/control/session.md](../../design/core/bridge-window/control/session.md#connection): the launch without `--mcp`, which the **Main menu** replaces.
- [design/testing.md](../../design/testing.md#live-tests) and [design/core/mcp-server/transports.md](../../design/core/mcp-server/transports.md): live checks choose **MCP** on the **Main menu**.
- On 2026-12-16, in a running game, the console served MCP from the **Main menu** at `http://127.0.0.1:4320/mcp`, unchanged in `.mcp.json`. Claude Code connected and read the tech tree.
