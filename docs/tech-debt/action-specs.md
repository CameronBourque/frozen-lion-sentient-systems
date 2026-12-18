# Action specs

An action's name, fields, and description sit in several bridge files, so a new order or action edits each of them.

This debt blocks no phase or step.

## Now

- `end_turn`, `set_policies`, `unlock_policies`, and `set_government` are [specs](../design/core/mod/actions/README.md#specs) in `packages/core/bridge/src/actions/turn.ts` and `government.ts`.
- The other 29 action tools, in 10 files in `packages/core/bridge/src/mcp/`, still pass `registerAction` their name, description, fields, and a function that calls `sendAction`. `registerAction` turns them into a spec with `run`.
- A unit order is written three times in the bridge, then once in the core mod:
	- Its name and fields in the `UnitOrder` type in `packages/core/bridge/src/actions/units.ts`.
	- Its description in the `ORDERS` record in `packages/core/bridge/src/mcp/unit-tools.ts`.
	- Its fields again in the tool's zod schema.
	- Its code in `packages/core/mod/Scripts/Actions/SentientSystemsCore_ActionsUnits.lua` and the files that file calls.
- `orderArgument` in `actions/units.ts` picks the one field that the core mod reads as its argument, from a fixed list of field names.
- `CALLS` in `packages/core/bridge/test/contract.test.ts` names each recorded action call's schema by hand.
- `docs/reference/tools.md` comes from the registered tools, so it follows the tools already.

## Proposal

Declare each action once, as a spec in `src/actions/`, and register every spec from one list. Unit orders become rows of one spec, and a test checks the specs against the core mod's functions.

## Tasks

1. Add the spec, `action`, and `runAction`, and make `registerAction` take a spec. Declare `end_turn` and the government tools as specs.
2. Declare the other single-call tools as specs, with `run` for `propose_peace`, and a check for the optional tile.
3. Declare each unit order as a row with its own fields, description, and Lua argument, and build `unit_action`'s schema and `UnitOrder` from the rows. Remove `orderArgument` and `ORDERS`.
4. Register every spec from one list, and remove `registerAction`'s positional form and the tool files that are left with no tools.
5. Add a test that compares each spec's `lua` function and argument count with the core mod's Lua, and each unit order with the core mod's orders. Build `CALLS`' action entries from the specs.
6. Move the decisions into the design docs, and delete this file and its index row.

## Done when

Each action and each order is declared once in the bridge, the tool, its type, and its description come from that declaration, and a new order edits one bridge file.
