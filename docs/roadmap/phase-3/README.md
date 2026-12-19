# Phase 3: Bridge GUI

This phase gives the bridge a window, so you set up and control an agent without a terminal, and a full-screen console that renders the same control layer.

**Gate.** You set up a single-agent game, start it, stop it, and resume it from the bridge window, without a terminal.

The gate passed on 2026-12-19, and the phase is done.

## What it proved

- The bridge holds one session with a game link, a connection, a setup, a run, and the MCP server. The status lists the actions that act now, with the reason for each one that doesn't, and the window and the console only render it.
- Setup is its own command, apart from **Start**. Nothing starts at launch, and a stop leaves the bridge running, so the next **Start** goes on from the game's state.
- The connection, the built-in agent or MCP, is chosen on the **Main menu** while the bridge runs, and the last one is saved. The MCP configuration comes in each file type and shape that clients read.
- Spending limits and a turn count are counted over the session, set from either front end, and saved.
- A ChatGPT sign-in stays in memory unless you choose to keep it.
- The control API serves the control layer on localhost, with an event stream, to the window. The window is a Tauri app with the bridge as its sidecar and a tray.

  It has a header with the run and link status, the run buttons, a feed that pages back through the current game and shows the agent's notes, and a sidebar for the connection, the setup, and the limits.
- The console draws the same screens on the full screen, with a header, a scrolling log pane, and a footer, and falls back to the line console.
- `--turns`, `--mcp`, and runs with no terminal are gone. `--end-turn-only` stays as a hidden flag for dev checks.
- A first install needs no config file. The console takes an API key as the window does, and the NSIS installer installs for the current user with no admin prompt. Core v0.93.0 was its first release.
- The installed app played a single-agent game with no terminal. With a game loaded, the window and the bridge took 207.3 MB private with the window open and 107.1 MB in the tray, and the game held its 60 fps cap. The checks are in [findings/tauri-window/](../../findings/tauri-window/README.md).

Design: [core/bridge-window/](../../design/core/bridge-window/README.md), [core/run-modes/](../../design/core/run-modes/README.md), [core/picker/](../../design/core/picker/README.md), [core/mcp-server/](../../design/core/mcp-server/README.md), [agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md).

The results are in [done/](done/README.md).
