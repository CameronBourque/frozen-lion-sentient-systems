# Phase 3: control steps

The finished steps of [phase 3](../README.md) that build the control layer: its runs, its limits, its API, and its status. The step table's `#` column sets their order.

## Run lifecycle

Pull request: feat(core): start and stop runs from the control layer.

It moved the start and stop of a run from `src/main.ts` into the control layer, so one bridge can stop a run and start another from the turn in progress. It added the run status with its listener, and log record listeners. The bridge still exits after a stop until [Console keys](console.md#console-keys).

- The runs, the restart prompt, and the resync are in [design/core/bridge-window/control/runs.md](../../../design/core/bridge-window/control/runs.md), and the calls in [design/core/bridge-window/control/README.md](../../../design/core/bridge-window/control/README.md#calls).
- `onRecord` is in [design/core/bridge/logs.md](../../../design/core/bridge/logs.md).
- A live game played a turn, stopped at `--turns 1`, and exited as before.

## Limit overrides

Pull request: feat(core): set limits for a session.

It added `sessionLimits` to the control layer, which holds the turn count and the spending limit overrides for one session in memory, and never writes the config file. A spending limit set during a run applies from the next model call, and the turn count counts from the turn in progress.

The status reports the turns left, the limits that apply, and the overrides. Nothing calls them outside the tests until [Console limits menu](console.md#console-limits-menu) and [Window sidebar](window-screens.md#window-sidebar).

- The overrides, the turn count, and the status are in [design/core/bridge-window/control/limits.md](../../../design/core/bridge-window/control/limits.md), and the calls in [design/core/bridge-window/control/README.md](../../../design/core/bridge-window/control/README.md#calls).
- The turn count's scope, one run, is in [design/agents/turn-loop/stopping.md](../../../design/agents/turn-loop/stopping.md).
- The tests ran against the fake game. The [Console limits menu](console.md#console-limits-menu) step checks a turn count in a running game.

## Control API

Pull request: feat(core): serve the control layer to the bridge window.

It added `--window`, which starts the bridge for the bridge window. The bridge connects to the game and waits in `setup` until the window starts a run, reads no keys, asks nothing in the terminal, and stays open after a stop.

It serves the control layer on `127.0.0.1` with a token from its `READY` line: the status, the calls that start, stop, pause, and resume a run and set the limits, and a stream of status changes and log records. A `quit` line on stdin, or the end of stdin, quits the bridge.

The console's and the window's control files moved into `src/control/console/` and `src/control/window/`, apart from the shared layer.

- `--window`, the routes, their replies, the checks on each request, the events, and stdin are in [design/core/bridge-window/control/control-api/README.md](../../../design/core/bridge-window/control/control-api/README.md). `frontEnd`, which decides when the console reads keys, is in [design/core/bridge-window/console/README.md](../../../design/core/bridge-window/console/README.md#fallback).
- The tests call each route through `node:http` with and without the token, with a wrong `Host` and `Origin`, and with refused values. A test starts the bridge as its own process, reads the `READY` line, and checks that it exits with code 0 when stdin closes and on a `quit` line.
- On 2026-12-08, in a running game with `--window --end-turn-only`, the status read `setup` until the first start. With a turn count of 1 set over the API, `POST /start` played one turn and went `idle` with the bridge still open.
- In the same check, a second start played the next turn, `turns: 0` got 400, and a `quit` line exited the bridge.
- The stream showed each phase change from `setup` to `running`, `stopping`, and `idle`, with the log records between them.
- That check first failed on a game with every victory off, where the state sent `victories` as `[]`. The state now leaves the section out, as the metrics already did, and [design/core/mod/json.md](../../../design/core/mod/json.md) says to do so for any object that can be empty.

## Actions in the status

Pull request: feat(core): list the actions that act now in the status.

It gave the status the bridge session, the game link, and `actions`, one entry for each control call with whether it acts now and the reason when it doesn't. Each control call checks its own entry, and the console's key line and key reader read the same entries.

The session is `launching` until `ready()`, which `main.ts` calls once the front end is attached, and `quitting` from a quit or a stop that exits the bridge. Only `quit` acts while launching, and nothing acts while quitting.

- The session, the game link, `ready()`, and `actions` are in [design/core/bridge-window/control/session.md](../../../design/core/bridge-window/control/session.md). The key line from `actions` is in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#status-line-and-keys).
- **Bridge session** and **Game link** are in [glossary/core.md](../../../glossary/core.md). The glossary passed the file length limit, so the step split it into [glossary/](../../../glossary/README.md) by topic.
- New tests cover the actions in each session and phase, the refusals while launching and quitting, and the game link as the fake game drops the client and it connects again. The console's key line tests passed with their expected lines unchanged.
- Five tests had started a second run after a stop that exits the bridge, which the session now refuses. They use a bridge that stays open, as the console and the window do.
- The bridge's own stops, from a quit, the turn count, a turn, and the game's end, read only the phase, since a quit sets the session before it stops the run.
- The step found that `setup` means both "the picker asks" and "nothing is set up", so `actions` can't keep the console's keys out of `setup`. The console keeps that check, and [Setup command](setup.md#setup-command) removes the phase.

## Session limits

Pull request: feat(core): count limits over the session and save them.

It made every limit count over the session, from the bridge's launch to its exit, so a stop and a new **Start** change no count. Each session limit counts from when it takes effect, and the start action refuses while one is reached.

`sessionLimits` holds the session's spend and turns, and `countAgain` is gone.

It renamed `tokensPerRun` and `costPerRun` to `tokensPerSession` and `costPerSession`, and set the config file's `schemaVersion` to 2. `migrateConfig` is the config file's first migration, and the bridge writes a migrated file back with its comments.

It moved the turn count into the config file as `turnsPerSession`, so `setLimits` sets every limit, and `setTurns`, `POST /turns`, and the `"turns"` limit name are gone.

`setLimits` takes `save`, which writes the values to the config file, and the console's **Limits** menu asks whether to save each new value.

- The session count, the save, and their decisions are in [design/core/bridge-window/control/limits.md](../../../design/core/bridge-window/control/limits.md), and the calls and routes in [design/core/bridge-window/control/README.md](../../../design/core/bridge-window/control/README.md#calls).
- `turnsPerSession`, the renamed keys, and the migration are in [design/core/bridge/settings.md](../../../design/core/bridge/settings.md). The turn count from the config file and the session spending limits are in [design/agents/turn-loop/stopping.md](../../../design/agents/turn-loop/stopping.md).
- "Turn limit" already named the limits on one turn, so the docs call `turnsPerSession` the turn count.
- New tests cover a limit set before and after turns are played, across runs, and **Use config value** after turns are played. They also cover a start refused at a limit, a version 1 file migrated and written back, a failed save, and a saved limit that the next start reads with the comments kept.
- On 2026-12-09, in a running game with `--end-turn-only`, a version 1 dev config loaded as version 2 with its comments kept. A first run played turns 1 to 4 and stopped on `x`, and a turn count of 1 then read 4 of 5.
- In the same check, the second run played one turn and stopped, and the key line dropped `[s] Start` at 5 of 5. A turn count of 1 saved from the menu read 5 of 6 with no override mark, and the file gained `turnsPerSession: 1`.
- A new launch read the saved limit as 0 of 1, played one turn, and stopped.

## Connection

Pull request: feat(core): choose the built-in agent or MCP while the bridge runs.

It added the connection to the status: `none`, the built-in agent, or `mcp`, with `connect(kind)` and `toMainMenu()` in the control layer. Both refuse while a run plays or is paused, and the setup, the runs, the limits, and the sign-in act only for the built-in agent.

A switch keeps the applied setup.

The control layer starts the MCP server when the connection becomes MCP and closes it when the connection leaves, in place of `main.ts` at launch. The status gives its state, `off`, `starting`, `serving`, or `failed` with the reason, and while it serves, the MCP configuration for its URL, as JSON.

The console chooses its connection at launch: MCP with `--mcp`, and the built-in agent otherwise. The window chooses its own.

- The connection, the MCP server state, and their decisions are in [design/core/bridge-window/control/session.md](../../../design/core/bridge-window/control/session.md#connection), the calls in [design/core/bridge-window/control/README.md](../../../design/core/bridge-window/control/README.md#calls). The actions are in [design/core/bridge-window/control/actions.md](../../../design/core/bridge-window/control/actions.md).
- The server's lifetime and the taken port are in [design/core/mcp-server/transports.md](../../../design/core/mcp-server/transports.md), and the configuration formats in [design/core/mcp-server/configuration.md](../../../design/core/mcp-server/configuration.md). The MCP connection turns the agent loop off, as [design/agents/turn-loop/turn-signal.md](../../../design/agents/turn-loop/turn-signal.md) says.
- **Built-in agent**, **Connection**, the bridge's **Main menu**, **MCP server**, and **SDK MCP server** are in [glossary/core.md](../../../glossary/core.md).
- The control layer's design passed the file length limit, so the step split it into [design/core/bridge-window/control/](../../../design/core/bridge-window/control/README.md), with the runs, the limits, and the setup.
- The step found that a server can't tell whether an MCP client is still connected, so the status gives the game link in place of a connected client. It also planned the [MCP configuration formats](mcp.md#mcp-configuration-formats) step.
- New tests cover each switch, a switch refused during a run and while paused, the setup kept across the **Main menu**, and the built-in agent's calls refused under MCP.
- Tests also cover the server's state as the connection switches, a taken port, a quick switch away and back, and a close before the exit.
- A test checks that the repo's `.mcp.json` matches the JSON configuration at the default `mcpPort`.
- On 2026-12-10, in a running game with `npm run mcp`, the bridge served at `http://127.0.0.1:4320/mcp`, the URL in `.mcp.json`. Claude Code connected, read the state, moved a warrior, and ended the turn, and the game started turn 2.
