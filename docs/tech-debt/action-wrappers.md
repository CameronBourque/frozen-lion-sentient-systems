# Action wrappers

Most files in `packages/core/bridge/src/actions/` only build one Lua call string, and they put text into Lua in three different ways.

This debt blocks no phase or step. Pick it up before the next batch of new actions, since each one adds a wrapper.

## Now

- `src/actions/` has 19 files with 656 lines, and `test/actions/` has 19 test files with 994 lines. Most of the tests compare the exact Lua string a wrapper sends.
- Most functions there take the player and the tool's fields and return `sendAction(client, "SentientSystems_X(...)")`.
- These keep logic of their own: `turn.ts` (its result schema), `changes.ts` (the watch), `proposePeace` in `deals.ts` (the wait for the answer), and the table builders in `policies.ts`, `world-congress.ts`, `units.ts`, and `cities.ts`.
- Text goes into Lua in three ways:
  - `JSON.stringify` in the action files, 27 times.
  - `luaString` in `src/lookup/lookup.ts`, which escapes quotes, backslashes, and control characters as `\ddd`.
  - A `^[A-Z0-9_]+$` check and bare quotes in `readPlacement` in `src/placement/placement.ts`.
- `JSON.stringify` writes a control character as `\u0001`. Lua 5.1 has no `\u` escape and reads it as the letter `u`, so the text changes. It can't break out of the string.
- The MCP tool files in `src/mcp/` already hold each tool's fields and call the wrapper with them, and `test/mcp/action-tools.test.ts` tests the tools through their public calls.

## Proposal

Move `luaString` into `src/actions/actions.ts` and add `luaCall(name, ...args)`, which writes numbers, booleans, `nil`, text, and lists of text as Lua. The tool files call `sendAction(client, luaCall("SentientSystems_X", playerID, ...))` directly.

Delete the wrappers that only build the string, and their exact-string tests. Keep the files with logic of their own. `readPlacement` and the lookup calls use `luaCall` too.

## Questions

- Does `luaCall` also write Lua tables, for the policy slots and the congress votes, or do those keep their own builders?
- Does each tool keep one test of the Lua it sends, or does a test of `luaCall` and the tool tests cover it?

## Done when

Every call into the core mod builds its text with one quoting function, the wrappers with no logic of their own are gone, and the tool tests pass.
