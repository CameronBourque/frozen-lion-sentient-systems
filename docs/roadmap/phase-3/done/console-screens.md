# Phase 3: console screen steps

The finished steps of [phase 3](../README.md) that draw the console on the full screen, from one screen model, and choose its screens and connection. The step table's `#` column sets their order.

## Console screen model

Pull request: refactor(core): print the console from one screen model.

It made the line console ready for the full screen with no change on screen. Each menu and text question draws through a drawing that the `Terminal` opens and closes, and the line console's drawing holds the other lines while it shows.

The bridge measures each character's width by its grapheme, and wraps lines as the terminal does. The logger writes to a pane that keeps the newest 1000 log lines, and the line console prints them from it.

- The screen, the pane, the drawing, and the character width are in [design/core/bridge-window/console/](../../../design/core/bridge-window/console/README.md#screen).
- Menus that draw through a drawing, rows counted by width, and Backspace by grapheme are in [design/core/picker/terminal-menus.md](../../../design/core/picker/terminal-menus.md#menus-and-questions). Held output from the pane is in [design/core/bridge-window/console/limits-menu.md](../../../design/core/bridge-window/console/limits-menu.md#held-output).
- On 2026-12-15, in a running game with `gpt-6.2-sol` in Subscription token mode, the console printed the log lines, the status lines, the setup menus, and the **Limits** menus as before the step. Lines held during the **Limits** menu printed once it closed.
- In the same check, `s`, Space, `x`, and a turn count of 1 started, paused, resumed, and stopped runs as before.

## Full-screen console layout

Pull request: feat(core): draw the console on the full screen.

It drew the console on the terminal's alternate screen, with the status in a header, the log lines or a menu in a pane, and the keys in a footer, redrawn on each line, status change, and resize. A closed menu question stays in the pane until the next one draws, so no log lines show between them.

The bridge uses the line console with `--plain`, with no terminal or `--mcp`, and in a terminal too small for a menu at the start. A terminal that shrinks during a run shows a line that asks for more rows.

- The layout, the drawing, and the terminal handling are in [design/core/bridge-window/console/full-screen/](../../../design/core/bridge-window/console/full-screen/README.md). The two docs on the console became the [design/core/bridge-window/console/](../../../design/core/bridge-window/console/README.md) folder.
- The fallback and its size check are in [design/core/bridge-window/console/README.md](../../../design/core/bridge-window/console/README.md#fallback). Which console the bridge picks is in [design/core/bridge-window/launch.md](../../../design/core/bridge-window/launch.md#without-a-terminal), and `--plain` is in [design/core/bridge/settings.md](../../../design/core/bridge/settings.md).
- On 2026-12-15, in Windows Terminal and the VS Code terminal, the full screen drew the console, and the setup menus went from one question to the next with no log lines between them.
- In the same check, a terminal too small at the start used the line console, and so did `npm run dev -- --plain` in a large one. npm keeps a flag given before `--` for itself, so `npm run dev --plain` drew the full screen.

## Console log pane

Pull request: feat(core): scroll the full-screen console's log lines.

It numbered the pane's lines and laid out the pane from a view that follows the newest line or holds one. PgUp, PgDn, Home, and End move the view before the key table reads a key, and a view that reaches the newest row follows again.

Rows at the pane's edges count the lines above and below it, up to `999+`. The footer labels the scroll keys, Home, and End only while each acts.

- The view, the scroll keys, the count rows, and the key labels are in [design/core/bridge-window/console/full-screen/feed-pane.md](../../../design/core/bridge-window/console/full-screen/feed-pane.md). The scroll keys outside the key table are in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#status-line-and-keys).
- The full-screen design passed the length limit, and became the [design/core/bridge-window/console/full-screen/](../../../design/core/bridge-window/console/full-screen/README.md) folder.
- On 2026-12-15, in a running game, PgUp held the pane still while turns played, and End followed the newest line again. The key labels came after that check, and no running game has shown them yet.

## Console header

Pull request: feat(core): show the run status in the full-screen console's header.

It drew the run's status on one header row at the top of the full screen: the title, the model, the phase, the turn, and each limit as played over the limit. A narrow row drops parts in a set order and keeps the phase and a reached limit.

A row in the warning colour shows under it for each link that is down, and with MCP the row shows the turn alone.

Each console lays out its own header from the status summary, and Enter, which prints the status lines, is the line console's key alone.

- The header, its drop order, its link rows, and the size check that counts them are in [design/core/bridge-window/console/full-screen/layout.md](../../../design/core/bridge-window/console/full-screen/layout.md#header). Enter is in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#status-line-and-keys).
- The link text and each limit's unit moved into the shared [status summary](../../../design/core/bridge-window/control/status-summary.md), so the window and the console say the same thing.
- On 2026-12-16, in a running game with a model, the spend in the header changed after each model call.

## Console screens

Pull request: feat(core): show the menus in the full-screen console's pane.

It drew each menu at the rows its drawing gives it, so the **Limits** menu and the setup menus fill the full screen's pane, again on each resize. A long menu's more markers count the rows out of sight, as the log pane's count rows do, and Esc goes back one menu in the picker.

The focus stays with the key reader that waits, so the step needed no key reader for the whole session.

- The focus is in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#keys-and-focus). The render a drawing calls, and the screens in the pane, are in [design/core/bridge-window/console/full-screen/layout.md](../../../design/core/bridge-window/console/full-screen/layout.md#drawing).
- A menu's window, its count rows, and a back row with no row of its own are in [design/core/picker/terminal-menus.md](../../../design/core/picker/terminal-menus.md#menus-and-questions). Esc back one menu in the picker is in [design/core/picker/menus.md](../../../design/core/picker/menus.md).
- Held output only in the line console is in [design/core/bridge-window/console/limits-menu.md](../../../design/core/bridge-window/console/limits-menu.md#held-output).
- On 2026-12-16, in a running game, `l` and Esc swapped the pane, and `e` walked the setup menus in the pane, with Esc back one menu.

## Console main menu

Pull request: feat(core)!: add the console main menu.

It gave the console the **Main menu**, which chooses the built-in agent or MCP as the window's does, and **Connection help**, which shows the MCP configuration to paste into a client. The status picks the console's screen, so the console and the window follow one flow, and `--mcp` is gone.

- **Screens.** The console opens on the saved connection, or on the **Main menu** with none saved. **Built-in agent** with no setup applied walks the picker, whose **Back** returns to the **Main menu**.

  The launch walks no picker of its own, so `setUpAtLaunch` went. The screens and the **Main menu** are in [design/core/bridge-window/console/README.md](../../../design/core/bridge-window/console/README.md#screens).
- **Connection help.** It shows first each time the connection becomes MCP, starting on JSON, with a file type row and a shape row, the clients that read the shape, and the text with nothing before its lines. `h` shows it again.

  It is in [design/core/bridge-window/console/mcp-screens.md](../../../design/core/bridge-window/console/mcp-screens.md). The window's frame is **MCP connection help**.
- **Esc.** Esc returns to the **Main menu** by the `main-menu` action, so it does nothing while a run plays. In **Connection help**, it goes back one screen. The keys are in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md).
- **Shared code.** `CONNECTIONS` moved to `src/control/views/connections.ts`, and the MCP state sentences and the file type and shape choice to `src/control/views/mcp-choice.ts`, so both front ends read them, as [design/core/bridge-window/page/frames.md](../../../design/core/bridge-window/page/frames.md) says.
- **No `--mcp`.** `--mcp` and `npm run mcp` are gone, so a terminal launch always reads keys. The launch is in [design/core/bridge-window/launch.md](../../../design/core/bridge-window/launch.md), and live checks choose **MCP** on the **Main menu**, as [design/testing.md](../../../design/testing.md#live-tests) says.
- Tests cover each screen's keys, Esc in each screen, and `--mcp` as an unknown option.
- On 2026-12-16, in a running game, the **Main menu** opened with no connection saved, and MCP opened on **Connection help** with the server's URL. Claude Code connected to the server through `.mcp.json` and read the tech tree, and Esc returned to the **Main menu**.
