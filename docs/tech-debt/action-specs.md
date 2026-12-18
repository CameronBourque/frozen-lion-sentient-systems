# Action specs

An action's name, fields, and description sit in several bridge files, so a new order or action edits each of them.

This debt blocks no phase or step.

## Now

- Every action tool is a [spec](../design/core/mod/actions/README.md#specs) in a file in `packages/core/bridge/src/actions/`, and `src/mcp/server.ts` registers the 35 specs from one list.
- `unit_action`'s 43 orders and `recruit_great_person`'s 3 actions are rows, each with its description, its Lua function, and its arguments.
- `propose_peace` is the one spec with `run`, because it waits for the answer, so a check can't read its calls from the spec.
- Nothing checks the specs against the core mod. A unit order's name is written once in the bridge and once in the core mod, where `SentientSystems_AddUnitAction` in `packages/core/mod/Scripts/Actions/SentientSystemsCore_ActionsUnits.lua` adds it to the `ACTIONS` table.
- `CALLS` in `packages/core/bridge/test/contract.test.ts` names each recorded action call's schema by hand.
- `docs/reference/tools.md` comes from the registered tools, so it follows the tools already.

## Proposal

Declare each action once, as a spec in `src/actions/`, and register every spec from one list. Unit orders and great person actions become rows of one spec, and a test checks the specs against the core mod's functions.

## Tasks

1. Add the spec, `action`, and `runAction`, and make `registerAction` take a spec. Declare `end_turn` and the government tools as specs.
2. Declare the other single-call tools as specs, with `run` for `propose_peace`, and a check for the optional tile.
3. Declare each unit order and great person action as a row with its own description, Lua function, and arguments, and build the tool from the rows. Register every spec from one list, and remove `registerAction`'s positional form, `UnitOrder`, `orderArgument`, and `ORDERS`.
4. Add a test that compares each spec's `lua` function and argument count with the core mod's Lua, and each unit order with the core mod's orders. Build `CALLS`' action entries from the specs.
5. Move the decisions into the design docs, and delete this file and its index row.

## Done when

Each action and each order is declared once in the bridge, the tool, its type, and its description come from that declaration, and a new order edits one bridge file.
