# Launch

The order the bridge launches in for every front end, and which front end starts a run at once or exits after a stop. Part of the [bridge window](README.md).

## Order

`launch` in `src/control/launch.ts` runs the same steps for every front end, in this order:

1. It connects to the game, and starts the MCP server with `--mcp` or the [control API](control/control-api.md) with `--window`.
2. It attaches the console, with `ready()`, and chooses the console's [connection](control/session.md#connection): MCP with `--mcp`, and the built-in agent otherwise. The window is attached later, once the control API listens, as the [session](control/session.md) says, and chooses its own connection.
3. It applies the setup at launch, with `setUpAtLaunch` in the [picker](../picker/menus.md). When the person leaves the picker, it quits the bridge.
4. It starts the console's key reader, when the console reads keys.
5. It starts a run, only where nobody can press **Start**: with no terminal, `--turns`, or `--mcp`, as [Without a terminal](#without-a-terminal) says. `--end-turn-only` starts one at once too, also in the console. The console and the window wait idle for **Start**.

`frontEnd` in `src/control/front-end.ts` says which steps each front end takes.

## Without a terminal

The console reads keys in a terminal, unless `--turns`, `--mcp`, or [`--window`](control/control-api.md) is given.

Without a terminal, or with `--turns` or `--mcp`, the bridge shows no status lines, starts a run at once, and exits when the run stops. Ctrl+C still quits through the signal.

- Scripts and live tests depend on the exit, and they run with no terminal or with `--turns`.
- With `--mcp`, the MCP client plays the turns, so no run starts and the keys would have nothing to start or stop.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge connects to the game before the setup at launch | The game loads while the picker asks, so a run that starts after the setup finds the game ready. The window already connected before its setup, so both front ends launch in one order |
| Nothing starts at launch where someone can press **Start**, except with `--end-turn-only` | A run spends from its first turn, so it starts only when the user asks, in the console as in the window. `--end-turn-only` spends nothing, and its live checks need no key press |
| Until the [launch flags](../../../roadmap/phase-3/launch-flags.md) step, `startAtLaunch` stays in `frontEnd` | The launches with no terminal, `--turns`, and `--mcp` read no keys, so nothing else starts their run. That step drops `--turns`, and a launch with no terminal needs `--end-turn-only`. `--mcp` starts no run, so the field goes |
| Without a terminal or with `--turns`, a stopped run still exits the bridge | Live tests and scripts wait for the exit, and nobody is there to press **Start** |
| One rule decides both the keys and the exit after a stop | A bridge that reads no keys can't start a run again, and one that reads them must stay open for `s`. Two rules could leave a bridge open with no way to start a run |
| With `--mcp`, the console reads no keys | No run starts with `--mcp`, so `s` and `x` would do nothing. Ctrl+C still exits |
