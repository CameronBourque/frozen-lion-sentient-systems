# Game calls through one module

Bridge files write Lua text and use the tuner client themselves, so the rules for calling the game live in many places.

This debt blocks no phase or step.

## Now

- `GameClient` in `packages/core/bridge/src/game/client.ts` wraps the tuner client, and the rest of the bridge takes it, except the preset files. Its `call`, `lines`, and `answers` run Lua in the core mod's state, and it holds `explainFailure` and `CORE_STATE`.
- Callers still pass Lua text to `call` and `lines`, built in two ways. Some use `luaCall` from `lua.ts`. Others write the text themselves, such as `` `SentientSystems_GetState(${playerID})` `` in `state/state.ts`, and `sendAction` takes finished Lua text.
- `mcp/game-number.ts` passes `print(${call})` to `lines` for the turn and the local player.
- The files in `preset/` take the tuner client and run Lua blocks in `MainMenu`, `IntroScreen`, and `My2K`.
- The tests fake the game by the exact Lua each call sends, such as `SentientSystems_Stash(SentientSystems_EndTurn(0, true))`. The preset tests get a tuner client from `startTuner`.

## Proposal

Make `packages/core/bridge/src/game/`, which holds the [game client](../design/core/bridge/game-client.md), the only importer of the tuner client. A caller names a core mod function and its arguments, or a menu step, and never writes Lua. `game/` also owns the connection, the output lines, and the error text.

The questions this file asked are answered:

- **The preset's Lua stays in the bridge, in `game/menu.ts`.** The core mod adds nothing to the front end, and the terms screens come up before any game exists. The check that the core mod is on can't run inside it either.
- **The turn and the local player come from a core mod function, `SentientSystems_GetGame()`, read through the stash.** Every read then takes one path, with one error text and a schema.

  The cost is a `SentientSystems_PrintPiece` request after the `SentientSystems_Stash` request, where `lines` takes one request, and a wait behind any stash read under way. Only the memory tool, the metrics file, and `mcp/player.ts` read these, never a turn's hot path.

Each task but the `SentientSystems_GetGame()` one sends the same Lua as before, so the existing tests show that nothing changed.

## Tasks

1. **`SentientSystems_GetGame()`.** Add the function to the core mod, read it through `call`, and delete `mcp/game-number.ts`. Check it in a live game. Commit: `refactor(core): read the turn and local player through the stash`.
2. **Name calls by function and arguments.** `call`, `lines`, and `sendAction` take a function name and its arguments, and build the Lua with `luaCall`, which moves into `game/`. No caller writes a call as text. Commit: `refactor(core): name each game call by its function and arguments`.
3. **Menu steps.** The Lua blocks in `preset/` move into `game/menu.ts` behind named steps on the game client, such as the setup and each terms screen, and `startTuner` leaves the tests. Commit: `refactor(core): run the preset's menu steps through the game module`.
4. **Lint and docs.** A lint rule fails any import of `tuner/client.ts` outside `game/`. Move the answers above into [game-client.md](../design/core/bridge/game-client.md), then delete this file and its index row. Commit: `refactor(core): lint the tuner client's imports`.

## Done when

Only `game/` imports the tuner client, no other bridge file holds Lua text, and lint checks the import.
