# Phase 3: Bridge GUI

This phase gives the bridge a window, so you set up and control an agent without a terminal. The console stays as a fallback for headless runs, on the same code as the window, and gets a full-screen layout. It is about the bridge only. The panels and options in the game come in later phases.

**Gate.** You set up a single-agent game, start it, stop it, and resume it from the bridge window, without a terminal.

## Starting point

The bridge runs in a console. The picker asks for the model at each start, the stop key or a limit stops the run and exits, and a restart resumes the turn. [findings/tauri-window.md](../../findings/tauri-window.md) proves the Tauri window, its sidecar, and its memory.

Design: [core/bridge-window/](../../design/core/bridge-window/README.md), [core/run-modes.md](../../design/core/run-modes.md), [core/picker.md](../../design/core/picker.md), [core/settings.md](../../design/core/settings.md), [core/subscription-token.md](../../design/core/subscription-token.md), [agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md), [core/logs.md](../../design/core/logs.md).

## Steps

The `#` column sets the order, and a step's file has no number. A step is one pull request, and its tasks are its commits.

| # | Step | Covers | Pull request title | Status |
| --- | --- | --- | --- | --- |
| 1 | Run lifecycle | Runs in the control layer, a new run after a stop, the status, and log records | `feat(core): start and stop runs from the control layer` | Done. See [done.md](done.md#run-lifecycle) |
| 2 | Limit overrides | Spending limits and a turn count set for a session, counted from the turn in progress | `feat(core): set limits for a session` | Done. See [done.md](done.md#limit-overrides) |
| 3 | Console keys | The status line, and the `s`, `x`, and `q` keys | `feat(core): start and stop runs with keys in the console` | Done. See [done.md](done.md#console-keys) |
| 4 | Console limits menu | Held console output, the `l` key, the **Limits** menu, and a pause while it is open | `feat(core): add the console limits menu` | Done. See [done.md](done.md#console-limits-menu) |
| 5 | Console key line | Only the keys that act in the run's phase | `feat(core): show only the keys that act in the run's phase` | Done. See [done.md](done.md#console-key-line) |
| 6 | Control API | `--window`, the localhost routes, the event stream, and the exit on stdin | `feat(core): serve the control layer to the bridge window` | Done. See [done.md](done.md#control-api) |
| 7 | [Picker over the control API](window-picker.md) | Picker questions as events, answers, provider readiness, and saving an API key | `feat(core): answer the picker over the control API` | |
| 8 | [Keep me signed in](plan-sign-in.md) | The setting, plan tokens in memory only, and the question | `feat(core): ask before keeping a ChatGPT sign-in` | |
| 9 | [App shell](app-shell.md) | The Tauri app, its sidecar, the tray, the Rust pins, the build script, and CI | `feat(core): add the bridge window app` | |
| 10 | [Window status view](window-status.md) | The page build, the event reader, the status panel, actions, and log lines | `feat(core): show the run status in the bridge window` | |
| 11 | [Window controls](window-controls.md) | **Start**, **Stop**, and the limits panel | `feat(core): start, stop, and set limits from the bridge window` | |
| 12 | [Window setup](window-setup.md) | The picker steps, the API key field, and the sign-in | `feat(core): set up the agent in the bridge window` | |
| 13 | [Full-screen console layout](console-screen.md) | The alternate screen, the log pane, the key line at the bottom, resizing, and the line console as the fallback | `feat(core): draw the console on the full screen` | |
| 14 | [Console menus in the full screen](console-overlays.md) | The picker, the **Limits** menu, and the text question in a box, and one key reader with a focus | `feat(core): ask the menus in the full-screen console` | |
| 15 | [Console log scrolling](console-scrolling.md) | The kept log lines, and PgUp, PgDn, Home, and End | `feat(core): scroll the full-screen console's log lines` | |
| 16 | [Console status bar](console-status-bar.md) | The phase, the turn, and the spend in a bar at the top | `feat(core): show the run status in a bar in the full-screen console` | |
| 17 | [Installer](installer.md) | The NSIS installer, the app's version, and the first release for other people | `feat(core): release the bridge window installer` | |
| 18 | [Phase 3 gate](gate.md) | Pass the gate, and measure the window with the game running | `docs: record the phase 3 gate` | |
| 19 | [Close out phase 3](close-out.md) | Update the docs, and release core | `docs: close phase 3` | |

These steps depend on others:

- Limit overrides, console keys, and the control API need the run lifecycle.
- The console limits menu needs limit overrides and console keys, and the console key line needs the console limits menu.
- The full-screen console layout needs the console key line. The console menus in the full screen, the console log scrolling, and the console status bar follow it in order. They need none of the window steps, so they can run beside them.
- The picker over the control API needs the control API, and keep me signed in needs the picker over it.
- The app shell needs the control API. The window status view and window controls follow it in order, and window controls also need limit overrides.
- Window setup needs keep me signed in and window controls.
- The installer needs the app shell, and the gate needs every step before it.

So the console steps and the app shell can run beside each other once the control API is in.

## Commits and pull requests

Each task in a step file is one commit, and the task names its subject line. Each commit holds its own tests and passes `npm run lint`, `npm run coverage`, `npm run typecheck`, and `npm run check-docs` by itself. Titles follow [rules/commits.md](../../rules/commits.md).

A commit that changes a design also updates the files in the step's `## Record`.
