# MCP tools

The tools the [MCP server](README.md) serves: state tools that read, action tools that act, and memory tools that write the player's memory files, with their results and their log records.

- **State tools.** `src/mcp/state-tools.ts` registers `get_state`, `get_choices`, `get_placement`, `get_tech_tree`, `get_civic_tree`, `get_governor_tree`, `get_trade_routes`, `get_great_work_moves`, `search_civilopedia`, and `read_civilopedia`.

  `get_choices` takes an optional `cityID`, which lists only that city in `production` and `purchases`.

  `get_trade_routes` and `get_great_work_moves` read one city's routes or one work's moves, which are too large for the state. Their schemas are in `src/state/city-routes.ts` and `src/state/great-work-moves.ts`.

  `read_civilopedia` opens a page by `pageID`, lists a section's pages by `sectionID`, or lists the sections with neither.

  Each call is logged at the `decisions` level as a `read` record with the player, the tool, its fields, whether it worked, and the bytes of its result.
- **Results.** `src/mcp/results.ts` returns a read as compact JSON text. A failed read, or a missing player, is a result marked `isError` with the error text, not a protocol error, so the model reads why.

  While the bridge isn't connected to the game, every tool answers at once that it isn't. A request would otherwise wait for the game's handshake, and the tool would never answer.

  Each tool's description names the fields whose meaning the JSON doesn't show, because the schemas' `.describe()` notes don't reach the model.
- **Action tools.** There is one tool per verb of the [action API](../mod/actions/README.md), such as `move_unit`, `set_production`, and `end_turn`.

  Each tool comes from the action's [spec](../mod/actions/README.md#specs), such as `endTurn` in `src/actions/turn.ts`, which `registerAction` in `src/mcp/action.ts` registers. So a field that every action has is added in one place.

  `ACTION_SPECS` in `src/actions/specs.ts` lists the specs in the order the tools show them.

  Every action tool requires `reason`, one sentence of at most 200 characters, first in its schema so a model gives it before the action's fields.

  `registerAction` adds it, and logs each action at the `decisions` level as an `action` record with the tool, the player, the reason, the fields, and the result.

  A tool that takes many actions has an `order` that names the one it took, which the record keeps as `order`, so the [feed](../bridge-window/page/feed/frame.md#feed-frame) can show it: the row a tool with [orders](../mod/actions/README.md#specs) took, such as `unit_action`'s `action`, `decide_city`'s `directive`, and `spy_mission`'s `mission` without `UNITOPERATION_SPY_`.

  A success returns the records the action changed and the blockers after it, as [changes.md](../mod/actions/changes.md#tool-result) says. `end_turn`, which opens no watch, returns "The game took the request." A [held request](../../architecture/held-requests.md) returns that it is held. A failed action returns its reason as a result marked `isError`.

  `unit_action` takes every order of the action API, one row each in `src/actions/units.ts`, and its description lists them from the rows. Each row names the field the core mod reads as its argument, and the core mod checks that an order has the fields it needs.

  An action with an optional tile, such as `unit_action` and `set_production`, refuses `x` without `y`, through `refuseHalfTile` in `src/actions/actions.ts`.
- **Memory tools.** `src/mcp/memory-tools.ts` registers `update_plan`, `add_journal_entry`, `record_decision`, and `record_result`, which write the player's [memory files](../../memory.md#files-on-disk) in the folder that the context's `memory` function returns. Phase 4 can return a restored snapshot's folder from it.

  `add_journal_entry` and `record_decision` read the turn from [`SentientSystems_GetGame()`](../mod/game.md) and file what they write under that turn. The plan is capped at 2000 characters, an entry at 1000, and a decision, its reason, and its result at 300 each, because every turn's prompt holds them.

  They change no game, so they don't go through `registerAction`. Each call is logged at the `decisions` level as a `plan`, `journal`, `decision`, or `decision_result` [note](../bridge/logs.md#notes). A file the bridge can't write fails the tool, not the bridge, and the note's `failure` holds the reason the tool gives.

## Decisions

| Decision | Reason |
| --- | --- |
| Separate Civilopedia tools for search and open: `search_civilopedia` and `read_civilopedia` | One tool with four modes chosen by its fields lets a model mix them, such as a query with a page ID. Search and open-by-ID are two ideas a model tells apart |
| Results are compact JSON text, with field notes in the descriptions | An `outputSchema` may not reach the model, and the state's schema would add several KB a turn. The Claude Code gate found two notes missing, the map's axes and the turn. See [claude-code-gate.md](../../../findings/agent-runs/claude-code-gate.md) |
| Each read is logged with the bytes it returned | Every read stays in the turn's conversation and is sent again with each later call, so a log shows how often the agent reads and what each read costs. The [MVP gate run](../../../findings/agent-runs/mvp-gate/README.md) couldn't tell how often the agent read the state |
| One action tool per verb, with set and queue in one tool | Each tool's schema holds only its own fields, so a model can't mix the fields of two actions. The tools cost more tokens in the tool list than one tool per area would |
| `reason` is first in every action's schema, with a 200 character cap | A model writes the fields in schema order, so it gives the reason before it picks the action's fields. The narrator panel shows one sentence, as [narration-and-messaging.md](../../agents/narration-and-messaging.md) says |
| An action's success returns what it changed | The game finishes some actions after the call returns, such as a move, so the result waits for the effect. The model doesn't read the whole state again to see it. See [changes.md](../mod/actions/changes.md) |
