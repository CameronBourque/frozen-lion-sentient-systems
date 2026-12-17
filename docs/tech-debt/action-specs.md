# Action specs

An action's name, fields, and description sit in several bridge files, so a new order or action edits each of them.

This debt blocks no phase or step. It goes more easily after [game-calls.md](game-calls.md).

## Now

- A unit order is written three times in the bridge, then once in the core mod:
	- Its name and fields in the `UnitOrder` type in `packages/core/bridge/src/actions/units.ts`.
	- Its description in the `ORDERS` record in `packages/core/bridge/src/mcp/unit-tools.ts`.
	- Its fields again in the tool's zod schema.
	- Its code in `packages/core/mod/Scripts/Actions/SentientSystemsCore_ActionsUnits.lua` and the files that file calls.
- `orderArgument` in `actions/units.ts` picks the one field that the core mod reads as its argument, from a fixed list of field names.
- On 2026-12-16, 12 files in `packages/core/bridge/src/mcp/` called `registerAction`, for 33 action tools. Each tool file pairs a function in `packages/core/bridge/src/actions/` with its schema and description.
- `docs/reference/tools.md` comes from the registered tools, so it follows the tools already.

## Proposal

Declare each action once, as a spec: its tool name, description, zod fields, the core mod function, and the order of its Lua arguments.

`registerAction` takes the spec, and the TypeScript type comes from the zod fields with `z.infer`.

For a tool with many orders, such as `unit_action`, each order is a row with its own fields and description, and the tool's schema is the union of the rows.

A new action is then one spec row, its Lua code, and their tests.

## Questions

- Do the specs live beside the tools in `mcp/`, so the `actions/` files go away, or does `actions/` hold the specs?
- Can a check compare each spec's Lua function and argument count with the core mod, as the contract test does for the state?

## Done when

Each action and each order is declared once in the bridge, the tool, its type, and its description come from that declaration, and a new order edits one bridge file.
