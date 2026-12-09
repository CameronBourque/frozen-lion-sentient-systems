# Launch

The order the bridge launches in for every front end, and which front end starts a run at once or exits after a stop. Part of the [bridge window](README.md).

## Order

`launch` in `src/control/launch.ts` runs the same steps for every front end, in this order:

1. It connects to the game, and starts the MCP server with `--mcp` or the [control API](control.md#control-api) with `--window`.
2. It attaches the console, with `ready()`. The window is attached later, once the control API listens, as the [session](control.md#session-and-game-link) says.
3. It applies the setup at launch, with `setUpAtLaunch` in the [picker](../picker.md#menus). When the person leaves the picker, it quits the bridge.
4. It starts the console's key reader, when the console reads keys.
5. It starts a run, when the front end starts one at launch.

`frontEnd` in `src/control/front-end.ts` says which steps each front end takes.

## Without a terminal

The console reads keys in a terminal, unless `--turns`, `--mcp`, or [`--window`](control.md#control-api) is given.

Without a terminal, or with `--turns` or `--mcp`, the bridge shows no status lines, starts a run at once, and exits when the run stops. Ctrl+C still quits through the signal.

- Scripts and live tests depend on the exit, and they run with no terminal or with `--turns`.
- With `--mcp`, the MCP client plays the turns, so no run starts and the keys would have nothing to start or stop.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge connects to the game before the setup at launch | The game loads while the picker asks, so a run that starts after the setup finds the game ready. The window already connected before its setup, so both front ends launch in one order |
| Without a terminal or with `--turns`, a stopped run still exits the bridge | Live tests and scripts wait for the exit, and nobody is there to press **Start** |
| One rule decides both the keys and the exit after a stop | A bridge that reads no keys can't start a run again, and one that reads them must stay open for `s`. Two rules could leave a bridge open with no way to start a run |
| With `--mcp`, the console reads no keys | No run starts with `--mcp`, so `s` and `x` would do nothing. Ctrl+C still exits |
