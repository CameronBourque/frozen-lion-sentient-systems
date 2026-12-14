# Launch

The order the bridge launches in for every front end, and which front end starts a run at once or exits after a stop. Part of the [bridge window](README.md).

## Order

`launch` in `src/control/launch.ts` runs the same steps for every front end, in this order:

1. It connects to the game, and starts the MCP server with `--mcp` or the [control API](control/control-api.md) with `--window`.
2. It attaches the console, with `ready()`, and chooses the console's [connection](control/session.md#connection): MCP with `--mcp`, and the built-in agent otherwise. The window is attached later, once the control API listens, as the [session](control/session.md) says, and chooses its own connection.
3. It applies the setup at launch in a terminal, with `setUpAtLaunch` in the [picker](../picker/menus.md). When the person leaves the picker, it quits the bridge.
4. It starts the console's key reader, when the console reads keys.
5. It starts a run with `--end-turn-only`, in the console or with no terminal. The console and the window otherwise wait idle for **Start**, and the window waits with `--end-turn-only` too.

`frontEnd` in `src/control/front-end.ts` says which steps each front end takes.

## Saved setup

Until [window setup](../../../roadmap/phase-3/window-setup.md) ends, the setup form can't hold an API key or sign in, so it can't set up a provider that isn't ready. A debug build of the app passes `--saved-setup` meanwhile. Window setup removes the flag.

The flag doesn't choose the connection, since the window's [**Main menu**](page/screens.md#main-menu) does. Once the window is attached, `applySavedSetup` in `src/control/setup-at-launch.ts` waits for the first status with the built-in agent.

Then it applies the config file's saved provider, run mode, model, and effort, unsaved, once. A switch keeps the applied setup, so the built-in agent has it each time it is chosen again.

When the setup is refused, the bridge logs `saved_setup_failed` with the reasons, and it waits idle with no setup.

Without `--window`, the console's picker asks, so the flag only warns. With `--end-turn-only`, no model plays, so it warns too.

## Without a terminal

Without a terminal and without [`--window`](control/control-api.md), the bridge logs `no_terminal` and exits with code 1, unless `--end-turn-only` is set. A run with no terminal and a model would spend with nobody to stop it.

With `--end-turn-only` and no terminal, the bridge shows no status lines, starts a run at once, and exits when the run stops: on the turn count, a game over, or the exit line, as [stopping.md](../../agents/turn-loop/stopping.md) says. Ctrl+C still quits through the signal. Scripts and live tests depend on the exit.

In a terminal, the console reads keys, unless `--mcp` is given. With `--mcp`, the MCP client plays the turns, so no run starts and the keys would have nothing to start or stop.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge connects to the game before the setup at launch | The game loads while the picker asks, so a run that starts after the setup finds the game ready. The window already connected before its setup, so both front ends launch in one order |
| Nothing starts at launch where someone can press **Start**, except with `--end-turn-only` | A run spends from its first turn, so it starts only when the user asks, in the console as in the window. `--end-turn-only` spends nothing, and its live checks need no key press |
| A launch with no terminal needs `--end-turn-only` | A run with a model spends from its first turn, and with no terminal nobody can stop it. `--end-turn-only` spends nothing, so scripts and live tests keep a launch with no terminal |
| Debug builds of the app apply the saved setup with `--saved-setup` until window setup | The window's main screen can't be checked in a game without a setup, and its setup form comes three steps later. The flag adds no route, and window setup removes it with the code it calls |
| `--saved-setup` waits for the built-in agent, and leaves the connection to the **Main menu** | The flag only stands in for the setup form, so the window's **Main menu** is checked as it ships. A setup applies only under the built-in agent, so the flag waits for it |
| `launch` decides the start at launch from `--end-turn-only`, with no field in `frontEnd` | Only `--end-turn-only` starts a run at launch, so a field would repeat the flag. The window is attached later and starts its own runs, so `launch` starts one only for a front end attached at launch |
| Without a terminal, a stopped run still exits the bridge | Live tests and scripts wait for the exit, and nobody is there to press **Start** |
| One rule decides both the keys and the exit after a stop | A bridge that reads no keys can't start a run again, and one that reads them must stay open for `s`. Two rules could leave a bridge open with no way to start a run |
| With `--mcp`, the console reads no keys | No run starts with `--mcp`, so `s` and `x` would do nothing. Ctrl+C still exits |
