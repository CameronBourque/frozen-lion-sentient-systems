# Game calls through one module

Several bridge files write Lua text and call the tuner client themselves, so the rules for calling the game live in many places.

This debt blocks no phase or step.

## Now

- `luaCall` in `packages/core/bridge/src/lua.ts` builds a call from a function name and arguments, and `readStash` in `packages/core/bridge/src/stash.ts` reads JSON through the core mod's stash and checks a zod schema.
- Other files write Lua as text and call `client.run`:
	- `packages/core/bridge/src/mcp/game-number.ts` runs `print(${call})`.
	- `packages/core/bridge/src/agents/game-wait.ts` runs `return`.
	- `packages/core/bridge/src/preset/setup.ts`, `preset/start.ts`, and `preset/terms.ts` run Lua blocks in the menu state.
	- `packages/core/bridge/src/connect.ts` runs the core mod's version and resync calls.
- Each caller decides its own Lua state, its error text, and how it reads the printed lines.

## Proposal

Make one module, `packages/core/bridge/src/game/`, the only importer of the tuner client. It offers:

- `call(fn, args, schema)`, which runs a core mod function, reads its JSON through the stash, and checks the schema.
- `print(fn, args)`, which reads the lines a call prints, for the event calls in `connect.ts`.
- `menu(lua)`, which runs a Lua block in the menu state, for the preset files.

The rest of the bridge imports only `game/`. A lint rule fails any other import of `packages/core/bridge/src/tuner/client.ts`.

## Questions

- Do the preset's Lua blocks move into the core mod as functions, so the menu state needs no Lua text from the bridge?
- Does `game-number.ts` become a core mod function that returns JSON, so every read goes through `call`?

## Done when

Only `game/` imports the tuner client, no other bridge file holds Lua text, and lint checks the import.
