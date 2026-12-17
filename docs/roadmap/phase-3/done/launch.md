# Phase 3: launch steps

The finished steps of [phase 3](../README.md) that set how the bridge launches. The step table's `#` column sets their order.

## Launch flags

Pull request: feat(core)!: drop --turns and runs with no terminal.

It left the console, `--window`, and a headless `--end-turn-only` run as the only ways to launch the bridge, so no run spends money where nobody can stop it. `--turns` is gone, and the config file's `turnsPerSession` sets the turn count. `--mcp` stayed until the [console main menu](console-screens.md#console-main-menu) chose MCP.

- **Launch.** Without a terminal and without `--window`, `frontEnd` refuses, and the bridge logs `no_terminal` and exits with code 1, unless `--end-turn-only` is set. The help text leaves out `--end-turn-only`.

  `launch` starts a run at launch only with `--end-turn-only`, so `startAtLaunch` is gone. The launch is in [design/core/bridge-window/launch.md](../../../design/core/bridge-window/launch.md).
- **Setup.** No launch applies the saved model with no terminal, so `applySavedSetup` is gone, and the picker runs only in a terminal, as [design/core/picker/menus.md](../../../design/core/picker/menus.md) says. `npm run ask` still calls the saved model without a terminal.
- **Exit line.** A headless `--end-turn-only` run stops on the turn count, a game over, or the exit line, and the bridge exits. In a terminal, the exit line only cancels the turns. Both are in [design/agents/turn-loop/stopping.md](../../../design/agents/turn-loop/stopping.md).
- **Log order.** `readLine` takes `chooseLogFile`, which runs before a line is logged, and `onEvent`, which runs after, so the log names a line before what the bridge did about it. This is in [design/core/bridge/logs.md](../../../design/core/bridge/logs.md).
- **Live checks.** The ways to start a run for a live check are in [design/testing.md](../../../design/testing.md#bridge-runs), and each finding's `## Method` that plays turns links there.
- Tests cover `--turns` as an unknown option, the refusal with no flag and with `--mcp`, and a terminal `--end-turn-only` launch that matches the console's. They also cover the headless launch order, each way a headless run ends, and the order of the handlers in `readLine`.
- On 2026-12-10, in a running game, a launch with no terminal and no flag logged "The bridge has no terminal, so nobody could stop a run" and exited with code 1.
- On the same day, with `--end-turn-only`, no terminal, and a turn count of 1, the agent ended turn 1, and the run stopped on "The session played its turn count of 1" with exit code 0.
- With no turn count, turns 2 to 6 played, and an exit to the main menu stopped the run on "The player exited to the main menu" with exit code 0.

## Saved connection

Pull request: feat(core): remember the last connection.

It saved the last connection chosen, so the window opens where the user left off, and shows the **Main menu** only when none is saved.

- **Setting.** The config file's `connection` holds `agent`, `mcp`, or blank, with no schema bump. `connect(kind, { save })` saves only a switch, keeping the file's comments.

  A save that fails logs `connection_warning` and still switches. The window's choices save. The launch's, `--mcp` among them, and the **Main menu** save nothing.
- **Launch.** The control layer starts on the front end's connection, since `connect` refuses while the bridge is launching. With MCP, it starts the MCP server.

  The window starts on the saved connection, or `none`. The console kept `--mcp` or the built-in agent until the [console main menu](console-screens.md#console-main-menu).
- **Saved setup.** `applySavedSetup` applies the saved setup at once when the window opens on the built-in agent, and otherwise waits for its first choice. A setup refuses while the bridge launches, so **Start** turns on a moment after the window's first status.
- **Main menu button.** The **Connection** frame has **Main menu** beside the switch in each connection, which posts `POST /main-menu` and follows the `main-menu` action.
- **No MCP Stop.** MCP's **Stop** posted the same call, so the header's run buttons now belong to the built-in agent only, and hide with MCP. A failed MCP server says to go back to the **Main menu**, then choose MCP.
- **Connection kinds.** `CONNECTION_KINDS` in `src/config.ts` holds the kinds, which the config's schema, the window's route, and the page read.
- Tests cover the setting, the save and its failure, the launch's connection with MCP serving from the start, the saved setup at launch, and the frame's buttons.
- **Live check.** On 2026-12-15, in the bridge window, a first launch with a blank `connection` showed the **Main menu**. After the built-in agent was chosen, the next launch opened on the run's screen with the saved setup applied and **Start** on, and nothing played.

  After MCP was chosen, the next launch served the MCP tools at once, with no run buttons. **Main menu** returned to the **Main menu** in each connection, and the file kept the connection chosen last.

  With port 4320 held on `127.0.0.1`, choosing MCP showed the failed server and its message. Once the port was free, **Main menu**, then MCP, served the tools. A listener on every address didn't hold the port, since Windows lets a bind to one address share it.

Where the results live:

- The saved connection, its save, and the launch's connection are in [control/session.md](../../../design/core/bridge-window/control/session.md#connection), and the setting is in [settings.md](../../../design/core/bridge/settings.md).
- The launch order and the saved setup are in [bridge-window/launch.md](../../../design/core/bridge-window/launch.md).
- The **Main menu** at launch is in [page/screens.md](../../../design/core/bridge-window/page/screens.md), the frame's button in [page/frames.md](../../../design/core/bridge-window/page/frames.md#connection-frame), and the run buttons in [page/header.md](../../../design/core/bridge-window/page/header.md#run-buttons).

## First install

Pull request: feat(core): start the bridge on a first install.

It let a first install start with no config file in either front end, gave the console the window's way to enter an API key, and made a bridge that can't start say why in the window app.

- **Console API key.** API key mode's **Provider** menu lists every provider, and the **Sign-in** menu's **API key** row shows with no key. Picking one with no key asks for it in a masked text question that takes a paste. The key goes through `setApiKey`, as in the window.

  After a list that played on a key, **What now?** offers **Enter another key** first.

  The menus are in [design/core/picker/menus.md](../../../design/core/picker/menus.md#api-key),, and the masked question in [design/core/picker/terminal-menus.md](../../../design/core/picker/terminal-menus.md#menus-and-questions).
- **No config file.** A missing file gets the template, which loads, and a warning with its path. One that can't be written loads from memory, and the bridge warns that it saves no setting. The missing-key and refused-key messages name the setup. This is in [design/core/bridge/settings.md](../../../design/core/bridge/settings.md).
- **Start error.** When the bridge can't spawn or exits before `READY`, the app shows the spawn's error or the bridge's last 20 lines in a native box from `tauri-plugin-dialog`, then exits. A **Quit** shows none. This is in [design/core/bridge-window/README.md](../../../design/core/bridge-window/README.md).
- **Smoke test.** `smoke:exe` runs the exe once, with `--window` and no config file, and checks the template, the `READY` line, and the exit, as the [bridge README](../../../../packages/core/bridge/README.md) says.
- Tests cover the key question, its refusal and Esc, **Enter another key**, the Sign-in menu's key row, the first load and its fallback, and the box's lines.
- On 2026-12-16, a key pasted in the console set up an API key model, and a start with no config file wrote the template and opened on the **Main menu**. In the window app, a config file with an unknown field showed the box naming `bogus: Unknown field`, and the app exited with code 1 after it.
