# Phase 2: action steps

The finished steps of [phase 2](../README.md) that change what the action tools return. The step table's `#` column sets their order.

## Action changes

Pull request: feat(core): report what each action changed.

Each action's result now holds the units and cities the action changed, in the state's shapes, and the end-turn blockers after it, so the model doesn't read the whole state again after an action.

The core mod opens a watch for each action and prints `ACTION_DONE` when the game event that shows its effect fires for that player and unit or city. The bridge waits for that line, or a fixed 300 ms for an action with no confirmed event, and then reads the records.

The game's own events, such as a unit built at the start of a turn, open no watch and never reach the bridge.

On 2026-11-30, in a running game, moves, stance orders, `found_city`, production, unit and building purchases, research, and civics each returned their records. The actions with an event returned in 176 to 232 ms, and those with the fixed wait in about 460 to 490 ms.

- When each action shows its effect, and the events each one fires, are in [findings/actions/action-timing.md](../../../findings/actions/action-timing.md).
- The watches, the `changed` records, and the open questions are in [design/core/mod/actions/changes.md](../../../design/core/mod/actions/changes.md).
- The `ACTION_DONE` line is in [design/core/mod/lines/README.md](../../../design/core/mod/lines/README.md#action-lines), and the tool result in [design/core/mcp-server/tools.md](../../../design/core/mcp-server/tools.md).
- The rules of play say an action's result shows what changed, as [design/agents/prompt.md](../../../design/agents/prompt.md#one-state-per-turn) says.
