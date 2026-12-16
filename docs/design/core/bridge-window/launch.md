# Launch

The order the bridge launches in for every front end, and which front end starts a run at once or exits after a stop. Part of the [bridge window](README.md).

## Order

`launch` in `src/control/launch.ts` runs the same steps for every front end, in this order:

1. It connects to the game, and starts the [control API](control/control-api.md) with `--window`. The control layer already holds the front end's [connection](control/session.md#connection): the saved one in the window, or `none`, and in the console MCP with `--mcp` and the built-in agent otherwise. With MCP, it starts the MCP server.
2. It attaches the console, with `ready()`. The window is attached later, once the control API listens, as the [session](control/session.md) says.
3. It applies the setup at launch in a terminal, with `setUpAtLaunch` in the [picker](../picker/menus.md). When the person leaves the picker, it quits the bridge.
4. It starts the console's key reader, when the console reads keys.
5. With `--window`, it applies the config file's [saved setup](#saved-setup) once the built-in agent is chosen, at launch or later.
6. It starts a run with `--end-turn-only`, in the console or with no terminal. The console and the window otherwise wait idle for **Start**, and the window waits with `--end-turn-only` too.

`frontEnd` in `src/control/front-end.ts` says which steps each front end takes.

## Saved setup

The window opens on the saved connection, or the [**Main menu**](page/screens.md#main-menu) with none saved. Once the window is attached, `applySavedSetup` in `src/control/setup-at-launch.ts` applies the saved setup at once when the connection is the built-in agent, and otherwise waits for the first status with it.

Then it applies the config file's saved provider, run mode, model, and effort, unsaved, once, so **Start** acts at once. A switch keeps the applied setup, so the built-in agent has it each time it is chosen again.

- **Nothing saved.** With no provider in the config file's model, it applies nothing, and **Start** stays off until the [setup form](page/setup-form.md) saves a setup.
- **Refused.** When the setup is refused, such as a plan that isn't signed in, the bridge logs `saved_setup_failed` with the reasons, and it waits idle with no setup. The setup form then opens on the saved setup, so the user fixes it there.
- **Console.** The console's picker asks at each launch, starting on the saved model, as its [menus](../picker/menus.md) say.
- **No model.** With `--end-turn-only`, no model plays, so nothing is applied.

## Without a terminal

Without a terminal and without [`--window`](control/control-api.md), the bridge logs `no_terminal` and exits with code 1, unless `--end-turn-only` is set. A run with no terminal and a model would spend with nobody to stop it.

With `--end-turn-only` and no terminal, the bridge shows no status lines, starts a run at once, and exits when the run stops: on the turn count, a game over, or the exit line, as [stopping.md](../../agents/turn-loop/stopping.md) says. Ctrl+C still quits through the signal. Scripts and live tests depend on the exit.

In a terminal, the console reads keys, unless `--mcp` is given. With `--mcp`, the MCP client plays the turns, so no run starts and the keys would have nothing to start or stop.

The console that reads keys draws the [full screen](console/full-screen/README.md) when the output is a terminal too. Otherwise the bridge prints lines with the [line console](console/README.md#fallback): with `--mcp`, with `--end-turn-only` and no terminal, with `--window`, with `--plain`, and in a terminal too small for the menus.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge connects to the game before the setup at launch | The game loads while the picker asks, so a run that starts after the setup finds the game ready. The window already connected before its setup, so both front ends launch in one order |
| Nothing starts at launch where someone can press **Start**, except with `--end-turn-only` | A run spends from its first turn, so it starts only when the user asks, in the console as in the window. `--end-turn-only` spends nothing, and its live checks need no key press |
| A launch with no terminal needs `--end-turn-only` | A run with a model spends from its first turn, and with no terminal nobody can stop it. `--end-turn-only` spends nothing, so scripts and live tests keep a launch with no terminal |
| The window applies the saved setup at launch, with no flag | **Save** writes the setup to the config file so the user doesn't set it up again at each launch. Applying it spends nothing until **Start**, so nothing starts at launch still holds |
| The saved setup waits for the built-in agent | A setup applies only under the built-in agent. The window opens on it when it is saved, and otherwise the **Main menu** chooses it |
| The window opens on the saved connection, with no flag | The user left off there, so a launch needs no click to go back. A model still spends nothing until **Start**, and MCP's server spends nothing |
| A saved setup that is refused leaves the bridge idle, and the form opens on it | A launch can't sign in or ask for a key, so the user fixes the setup in the form, which starts on the saved one instead of a blank choice |
| `launch` decides the start at launch from `--end-turn-only`, with no field in `frontEnd` | Only `--end-turn-only` starts a run at launch, so a field would repeat the flag. The window is attached later and starts its own runs, so `launch` starts one only for a front end attached at launch |
| Without a terminal, a stopped run still exits the bridge | Live tests and scripts wait for the exit, and nobody is there to press **Start** |
| One rule decides both the keys and the exit after a stop | A bridge that reads no keys can't start a run again, and one that reads them must stay open for `s`. Two rules could leave a bridge open with no way to start a run |
| With `--mcp`, the console reads no keys | No run starts with `--mcp`, so `s` and `x` would do nothing. Ctrl+C still exits |
