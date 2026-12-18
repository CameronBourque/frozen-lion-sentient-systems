# Action specs

An action's name, fields, and description sit in several bridge files, so a new order or action edits each of them.

This debt blocks no phase or step.

## Now

- Every action tool is a [spec](../design/core/mod/actions/README.md#specs) in a file in `packages/core/bridge/src/actions/`, and `ACTION_SPECS` in `src/actions/specs.ts` lists the 35 specs.
- `unit_action`'s 43 orders and `recruit_great_person`'s 3 actions are rows, each with its description, its Lua function, and its arguments.
- `propose_peace` is the one spec with `run`, because it waits for the answer. Its `calls` names its two Lua functions.
- `packages/core/bridge/test/contract.test.ts` checks each spec's Lua functions and their parameter counts against the core mod, and `unit_action`'s rows against the core mod's unit actions. Its `CALLS` takes each action's schema from its spec, and the Lua tests record every action's result.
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
