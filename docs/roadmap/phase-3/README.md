# Phase 3: Bridge GUI

This phase gives the bridge a window, so you set up and control an agent without a terminal, and a full-screen console that renders the same control layer.

In both, you pick the built-in agent or MCP on the **Main menu**, set up the agent apart from starting it, and press **Start** to play. It is about the bridge only. The panels and options in the game come in later phases.

**Gate.** You set up a single-agent game, start it, stop it, and resume it from the bridge window, without a terminal.

## Starting point

The bridge runs in a console. The picker asks for the model at each start, the stop key or a limit stops the run and exits, and a restart resumes the turn. [findings/tauri-window/window.md](../../findings/tauri-window/window.md) proves the Tauri window, its sidecar, and its memory.

Design: [core/bridge-window/](../../design/core/bridge-window/README.md), [core/run-modes/](../../design/core/run-modes/README.md), [core/picker/](../../design/core/picker/README.md), [core/settings.md](../../design/core/bridge/settings.md), [core/run-modes/subscription-token.md](../../design/core/run-modes/subscription-token.md), [core/mcp-server/](../../design/core/mcp-server/README.md), [agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md), [core/logs.md](../../design/core/bridge/logs.md).

## Shape after the redesign

Steps 1 to 6 built the control layer on the console's flow. The steps after them reshape it so both front ends only render one snapshot:

- The bridge holds one session with a game link, a **connection**, which is the built-in agent or MCP, a setup, a run, and the MCP server. The status lists the actions that act now, with the reason for each one that doesn't.
- Setup is its own command, apart from **Start**. Nothing starts at launch, except under the dev flag `--end-turn-only`.
- The console and the window are the only drivers, apart from a headless `--end-turn-only` run for dev checks. `--turns` and other runs with no terminal go away, and `--mcp` goes once the console's **Main menu** chooses MCP.

## Steps

The `#` column sets the order, and a step's file has no number. A step is one pull request, and its tasks are its commits. The finished steps are in [done/](done/README.md).

| # | Step | Covers | Pull request title | Status |
| --- | --- | --- | --- | --- |
| 1 | Run lifecycle | Runs in the control layer, a new run after a stop, the status, and log records | `feat(core): start and stop runs from the control layer` | Done. See [control.md](done/control.md#run-lifecycle) |
| 2 | Limit overrides | Spending limits and a turn count set for a session, counted from the turn in progress | `feat(core): set limits for a session` | Done. See [control.md](done/control.md#limit-overrides) |
| 3 | Console keys | The status line, and the `s`, `x`, and `q` keys | `feat(core): start and stop runs with keys in the console` | Done. See [console.md](done/console.md#console-keys) |
| 4 | Console limits menu | Held console output, the `l` key, the **Limits** menu, and a pause while it is open | `feat(core): add the console limits menu` | Done. See [console.md](done/console.md#console-limits-menu) |
| 5 | Console key line | Only the keys that act in the run's phase | `feat(core): show only the keys that act in the run's phase` | Done. See [console.md](done/console.md#console-key-line) |
| 6 | Control API | `--window`, the localhost routes, the event stream, and the exit on stdin | `feat(core): serve the control layer to the bridge window` | Done. See [control.md](done/control.md#control-api) |
| 7 | Setup module | The picker's rules apart from its menus | `refactor(core): split the picker's rules from its menus` | Done. See [setup.md](done/setup.md#setup-module) |
| 8 | Actions in the status | The session, the game link, and the actions that act now, and the key line from them | `feat(core): list the actions that act now in the status` | Done. See [control.md](done/control.md#actions-in-the-status) |
| 9 | Setup command | `applySetup`, a start that refuses with a reason, and the `e` key | `feat(core): set up the model apart from starting a run` | Done. See [setup.md](done/setup.md#setup-command) |
| 10 | No start at launch | Connect before setup, and no start at launch | `feat(core): wait for Start after setup` | Done. See [setup.md](done/setup.md#no-start-at-launch) |
| 11 | Session limits | Limits counted over the session, the run limits renamed to session limits, a turn count in the config file, and saving limits | `feat(core): count limits over the session and save them` | Done. See [control.md](done/control.md#session-limits) |
| 12 | Keep me signed in | The setting, plan tokens in memory only, the sign-in as a setup action, and the console's question | `feat(core): ask before keeping a ChatGPT sign-in` | Done. See [setup.md](done/setup.md#keep-me-signed-in) |
| 13 | Connection | The built-in agent or MCP, chosen while the bridge runs, and the MCP server's state | `feat(core): choose the built-in agent or MCP while the bridge runs` | Done. See [control.md](done/control.md#connection) |
| 14 | MCP configuration formats | The MCP configuration in each file type and shape that clients read | `feat(core): give the MCP configuration in more formats` | Done. See [mcp.md](done/mcp.md#mcp-configuration-formats) |
| 15 | Launch flags | Drop `--turns` and runs with no terminal, and hide `--end-turn-only` | `feat(core)!: drop --turns and runs with no terminal` | Done. See [launch.md](done/launch.md#launch-flags) |
| 16 | Window routes | Setup, connection, sign-in, and saved limits over the control API | `feat(core): set up the agent over the control API` | Done. See [window.md](done/window.md#window-routes) |
| 17 | App shell | The app's package, the Rust pins, the build script, the sidecar, and the tray | `feat(core): add the bridge window app shell` | Done. See [window.md](done/window.md#app-shell) |
| 18 | App CI | The Rust test layout, one Windows job for the Rust checks, tests, and build, and the Rust rules | `ci: check and build the bridge window app` | Done. See [window.md](done/window.md#app-ci) |
| 19 | Window page | The shared status summary, the page build and its checks, the bridge address, and the event reader | `feat(core): read control events in the bridge window` | Done. See [window.md](done/window.md#window-page) |
| 20 | Window main screen | The header, the run buttons, and the feed of the current game's recent records | `feat(core): show the run in the bridge window` | Done. See [window.md](done/window-screens.md#window-main-screen) |
| 21 | Window sidebar | The sidebar, and its Setup and Limits frames | `feat(core): add the bridge window sidebar` | Done. See [window-screens.md](done/window-screens.md#window-sidebar) |
| 22 | Window main menu | The **Main menu**, the **Connection** frame, and the MCP configuration | `feat(core): choose the connection in the bridge window` | Done. See [window-screens.md](done/window-screens.md#window-main-menu) |
| 23 | Window setup | The setup form, its run modes, and the sign-in | `feat(core): set up the agent in the bridge window` | Done. See [window-screens.md](done/window-screens.md#window-setup) |
| 24 | Window feed pages | Record cursors, older records over the control API, and scrolling back through the current game's feed | `feat(core): page back through the bridge window's feed` | Done. See [window-feed.md](done/window-feed.md#window-feed-pages) |
| 25 | Window agent notes | The agent's plan, journal, decisions, and results in a **Notes** tab of the feed | `feat(core): show the agent's notes in the bridge window` | Done. See [window-feed.md](done/window-feed.md#window-agent-notes) |
| 26 | Window link status | A line in the header while the game or the model can't be reached | `feat(core): show the game and model links in the bridge window` | Done. See [window-header.md](done/window-header.md#window-link-status) |
| 27 | Saved connection | The last connection saved and chosen at launch, the **Main menu** only with none saved, and a **Main menu** button in the window | `feat(core): remember the last connection` | Done. See [launch.md](done/launch.md#saved-connection) |
| 28 | Console screen model | One drawing for each menu, each character's width, and the line console printed from a pane of log lines | `refactor(core): print the console from one screen model` | Done. See [console-screens.md](done/console-screens.md#console-screen-model) |
| 29 | Full-screen console layout | The alternate screen, the header, pane, and footer, resizing, and the fallback | `feat(core): draw the console on the full screen` | Done. See [console-screens.md](done/console-screens.md#full-screen-console-layout) |
| 30 | Console log pane | A view of the pane's numbered lines, the scroll keys, their labels, and the count rows | `feat(core): scroll the full-screen console's log lines` | Done. See [console-screens.md](done/console-screens.md#console-log-pane) |
| 31 | Console header | The status row, link rows, and the line console's Enter | `feat(core): show the run status in the full-screen console's header` | Done. See [console-screens.md](done/console-screens.md#console-header) |
| 32 | Console screens | The menus in the full-screen pane | `feat(core): show the menus in the full-screen console's pane` | Done. See [console-screens.md](done/console-screens.md#console-screens) |
| 33 | Console main menu | The **Main menu**, the MCP screens, Esc, and dropping `--mcp` | `feat(core)!: add the console main menu` | Done. See [console-screens.md](done/console-screens.md#console-main-menu) |
| 34 | First install | An API key typed in the console, no config file in any front end, and the bridge's start error in a message box | `feat(core): start the bridge on a first install` | Done. See [launch.md](done/launch.md#first-install) |
| 35 | Installer | The data folder, the NSIS installer, its console shortcut, the app's version, the updater files, and the first release for other people | `feat(core): release the bridge window installer` | Done. See [release.md](done/release.md#installer) |
| 36 | Phase 3 gate | Check the released installer, pass the gate, and measure the window with the game running | `docs: record the phase 3 gate` | Done. See [gate.md](done/gate.md#phase-3-gate) |
| 37 | [Close out phase 3](close-out.md) | Update the docs, and release core | `docs: close phase 3` | |

These steps depend on others:

- The setup command needs the setup module and the actions in the status. No start at launch and keep me signed in need the setup command.
- Session limits need the actions in the status.
- The connection needs no start at launch. The MCP configuration formats need the connection. The launch flags need the connection and session limits.
- The window routes need session limits, keep me signed in, and the connection.
- The app shell needs only the control API, so it can run beside the steps before it. App CI follows it.
- The window page needs app CI and the actions in the status, and the window main screen follows it. The window sidebar needs the main screen and the window routes, and the window main menu and window setup follow it in order. The window main menu also needs the MCP configuration formats.
- The window feed pages, the window agent notes, and the window link status need only the window main screen, so they can run beside the other window steps.
- The console screen model needs the launch flags. The full-screen console layout, the console log pane, the console header, the console screens, and the console main menu follow it in order. The console main menu also needs the MCP configuration formats.
- The console header also needs the window page, for its status summary. The console steps need no other window step, so they can run beside them.
- The first install needs window setup and the console main menu. The installer needs app CI and the first install, and the gate needs every step before it.

## Commits and pull requests

Each task in a step file is one commit, and the task names its subject line. Each commit holds its own tests and passes `npm run lint`, `npm run coverage`, `npm run typecheck`, and `npm run check-docs` by itself. Titles follow [rules/commits.md](../../rules/commits.md).

A commit that changes a design also updates the files in the step's `## Record`.
