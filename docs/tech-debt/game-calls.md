# Game calls through one module

Bridge files write Lua text and use the tuner client themselves, so the rules for calling the game live in many places.

This debt blocks no phase or step.

## Now

- `TunerClient` from `packages/core/bridge/src/tuner/client.ts` is passed through most of the bridge. Most files only hand it on to `readStash` in `stash.ts` or `sendAction` in `actions/actions.ts`.
- Callers build a core mod call in two ways. Some use `luaCall` from `lua.ts`. Others write the text themselves, such as `` `SentientSystems_GetState(${playerID})` `` in `state/state.ts`, and `sendAction` takes finished Lua text.
- Other files call `client.run` themselves, each with its own Lua state, error text, and reading of the printed lines:
	- `connect.ts` runs the core mod's version and resync calls and reads their event lines.
	- `mcp/game-number.ts` runs `print(${call})` for the turn and the local player.
	- `agents/game-wait.ts` runs `return` to see whether the game answers.
	- `preset/setup.ts`, `preset/start.ts`, and `preset/terms.ts` run Lua blocks in `MainMenu`, `IntroScreen`, and `My2K`.
- The client is used for more than calls:
	- its `output` lines, in `main.ts`, `actions/changes.ts`, `preset/start.ts`, and `control/session.ts`
	- its connection: `connect`, `close`, `isConnected`, and the `connected` and `disconnected` events
	- its list of Lua states: `forgetStates` in `game-load.ts` and `listStates` in `preset/setup.ts`
- `explainFailure` in `errors.ts` checks the tuner's error classes, and `CORE_STATE` lives in `connect.ts`.
- The tests fake the game by the exact Lua each call sends, such as `SentientSystems_Stash(SentientSystems_EndTurn(0, true))`.

## Proposal

Make `packages/core/bridge/src/game/` the only importer of the tuner client. A caller names a core mod function and its arguments, or a menu step, and never writes Lua. `game/` also owns the connection, the output lines, and the error text, since each depends on the tuner.

The questions this file asked are answered:

- **The preset's Lua stays in the bridge, in `game/menu.ts`.** The core mod adds nothing to the front end, and the terms screens come up before any game exists. The check that the core mod is on can't run inside it either.
- **The turn and the local player come from a core mod function, `SentientSystems_GetGame()`, read through the stash.** Every read then takes one path, with one error text and a schema.

  The cost is a `SentientSystems_PrintPiece` request after the `SentientSystems_Stash` request, where `print` takes one request, and a wait behind any stash read under way. Only the memory tool, the metrics file, and `mcp/player.ts` read these, never a turn's hot path.

Until the last tasks, each task sends the same Lua as before, so the existing tests show that nothing changed.

## Tasks

1. **Add `game/`.** It wraps the client with `call`, `print`, `answers()`, the connection, the output lines, and `forgetStates`, and holds `explainFailure` and `CORE_STATE`. Files that took a `TunerClient` take the `Game`. Commit: `refactor(core): reach the game through one module`.
2. **Name calls by function and arguments.** `call` and `sendAction` take a function name and its arguments, and build the Lua with `luaCall`, which moves into `game/`. No caller writes a call as text. Commit: `refactor(core): name each game call by its function and arguments`.
3. **Menu steps.** The Lua blocks in `preset/` move into `game/menu.ts` behind named steps: whether the core mod is on, the autosave, the setup, the host, each terms screen, and whether a Lua state is up. Commit: `refactor(core): run the preset's menu steps through the game module`.
4. **`SentientSystems_GetGame()`.** Add the function to the core mod, read it through `call`, and delete `mcp/game-number.ts`. Check it in a live game. Commit: `refactor(core): read the turn and local player through the stash`.
5. **Lint and docs.** A lint rule fails any import of `tuner/client.ts` outside `game/`. Move the module and the answers above into [reads.md](../design/core/bridge/reads.md), [connect-and-load.md](../design/core/bridge/connect-and-load.md), and [tuner-client.md](../design/core/bridge/tuner-client.md), then delete this file and its index row. Commit: `refactor(core): lint the tuner client's imports`.

## Done when

Only `game/` imports the tuner client, no other bridge file holds Lua text, and lint checks the import.
