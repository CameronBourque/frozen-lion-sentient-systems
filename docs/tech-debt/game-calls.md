# Game calls through one module

Bridge files write Lua text and use the tuner client themselves, so the rules for calling the game live in many places.

This debt blocks no phase or step.

## Now

- `GameClient` in `packages/core/bridge/src/game/client.ts` wraps the tuner client, and the rest of the bridge takes it. Its `call`, `lines`, and `answers` run Lua in the core mod's state, and `menu` runs the preset's steps in the front end.
- Callers of `call`, `lines`, and `sendAction` pass a function name and its arguments, and `luaCall` in `game/lua.ts` writes the Lua text.
- In `src/` and `scripts/`, only `game/` imports the tuner client, but nothing checks it. The probe methods in `findings/` still tell a script to call `TunerClient.run`.

## Proposal

Make `packages/core/bridge/src/game/`, which holds the [game client](../design/core/bridge/game-client.md), the only importer of the tuner client. A caller names a core mod function and its arguments, or a menu step, and never writes Lua. `game/` also owns the connection, the output lines, and the error text.

The questions this file asked are answered:

- **The preset's Lua stays in the bridge, in `game/menu.ts`.** The core mod adds nothing to the front end, and the terms screens come up before any game exists. The check that the core mod is on can't run inside it either.
- **The turn and the local player come from a core mod function, `SentientSystems_GetGame()`, read through the stash.** [game.md](../design/core/mod/game.md) records it.

Each task left sends the same Lua as before, so the existing tests show that nothing changed.

## Tasks

1. **Lint and docs.** A lint rule fails any import of `tuner/client.ts` outside `game/` and the tuner's own tests, and the probe methods name the game client. Move the answers above into [game-client.md](../design/core/bridge/game-client.md), and delete this file and its row. Commit: `refactor(core): lint the tuner client's imports`.

## Done when

Only `game/` imports the tuner client, no other bridge file holds Lua text, and lint checks the import.
