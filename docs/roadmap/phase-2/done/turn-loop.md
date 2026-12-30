# Phase 2: turn loop steps

The finished steps of [phase 2](../README.md) that play the agent's turns: the loop, the end turn, the limits, the unit orders it adds, the game options it checks, and how it stops. The step table's `#` column sets their order.

## Agent loop

Pull request: feat(core): add the agent loop.

It added the agent loop: `playTurn` in `src/agents/loop.ts` reads the state and the memory, sends the prompt and the MCP tools to the model, and runs its tool calls through an in-process MCP server until `end_turn` goes through.

`turnSignal` in `src/agents/turn-signal.ts` starts a turn on each `AGENT_TURN`, from the game or the resync, and builds each player's agent the first time.

On 2026-11-26, the bridge executable, alone in an empty folder, played turn 1 of a saved game on a ChatGPT plan with no manual help, and logged each action with its reason. It played on to turn 5, because nothing yet stops it after an end turn.

- The turn signal and one turn are in [design/agents/turn-loop/](../../../design/agents/turn-loop/turn-signal.md).
- `connectClient`, `toolDefinitions`, and `callTool` are in [design/core/mcp-server/transports.md](../../../design/core/mcp-server/transports.md), and the reply's messages are in [design/core/bridge/model-client.md](../../../design/core/bridge/model-client.md).
- The live run, its tokens, its plan usage, and the prompt cache question are in [findings/agent-runs/agent-loop.md](../../../findings/agent-runs/agent-loop.md#agent-loop-run).

## End turn

Pull request: feat(core): play turn after turn.

It made the agent loop play turn after turn. Each agent keeps the game turn it last ended and skips a later signal on that turn, and a turn the game starts again tells the model it is still the same turn.

A game load cancels the running turn and resets the agents, and a turn waits while the game doesn't answer, so no model call goes to a game that is loading. `turn_ended` logs the game turn, and a failed tool call logs why it failed.

On 2026-11-26, the bridge executable ended turns 1 to 10 in a row with no manual help, and logged each tool call and each action with its reason. Two cancelled ends played again once each, and a load mid-turn cancelled the turn and replayed the loaded turn.

- The turn change, the `again` case, and the tool call log are in [design/agents/turn-loop/](../../../design/agents/turn-loop/README.md#one-turn), and the turn message's `again` line in [design/agents/prompt.md](../../../design/agents/prompt.md#public-calls).
- The cancel, the reset, and the wait for a silent game are in [design/agents/game-load.md](../../../design/agents/game-load.md), and the stale memory check after a load in [design/memory.md](../../../design/memory.md#stale-memory).
- The run, its tokens, its plan usage, and the load signal's turn are in [findings/agent-runs/agent-loop.md](../../../findings/agent-runs/agent-loop.md#end-turn-run).

## Turn limits

Pull request: feat(core): add turn limits.

It added three limits on each agent turn, set in `limits` in the config file: `retriesPerAction`, `actionsPerTurn`, and `turnMinutes`, with `3`, `250`, and `15` as the defaults.

A turn at a limit stops, and logs `turn_stopped` as a warning that names the limit. A reply with no tool call counts as a failure, in place of the old stop after two such replies.

On 2026-11-27, the bridge executable on a ChatGPT plan, with `actionsPerTurn` set to `1`, took one `move_unit` on turn 1 and logged that the turn reached the actions per turn limit of 1. The game stayed on turn 1, because a stopped turn then sent no end turn. The [forced end turn](#forced-end-turn) step changed that.

- The limits, their defaults, and what each one counts are in [design/agents/turn-loop/failure-handling.md](../../../design/agents/turn-loop/failure-handling.md), and the `limits` field in [design/core/bridge/settings.md](../../../design/core/bridge/settings.md).

## Forced end turn

Pull request: feat(core): force the end turn at the turn limit.

A turn limit now ends the turn with `force`. The forced end's result lists the blockers and the units it skipped, and the loop logs each one as a warning. A forced end that fails stops the turn as before.

On 2026-11-27, the bridge executable on a ChatGPT plan, with `actionsPerTurn` set to `1`, forced the end of turns 1 and 2 and named each skipped blocker and unit. Turn 3 began with no manual help.

- The forced end and its log are in [design/agents/turn-loop/failure-handling.md](../../../design/agents/turn-loop/failure-handling.md), and the skipped list in [design/core/mod/actions/turn.md](../../../design/core/mod/actions/turn.md).
- What each forced end skipped is in [findings/actions/end-turn.md](../../../findings/actions/end-turn.md#the-end-turn-action).

## Auto-explore

Pull request: feat(core): add auto-explore to unit actions.

The model can now set a unit to auto-explore with `unit_action`, and `wake` stops it with the game's cancel command when the game refuses wake. Plain code gives no unit orders, because a fortify can't be undone on the turn it starts.

On 2026-11-27, a scout set to explore moved at once and left the unit blockers. On the next turn, `wake` returned ok, and the scout needed orders again.

- The explore order and the wake fallback are in [design/core/mod/actions/units.md](../../../design/core/mod/actions/units.md#stances), and the rule that the model gives every unit order is in [design/agents/turn-loop/](../../../design/agents/turn-loop/README.md#decisions).
- How auto-explore behaves is in [findings/actions/unit-orders/auto-explore.md](../../../findings/actions/unit-orders/auto-explore.md).

## Game options

Pull request: feat(core): warn when quick movement or quick combat is off.

When an agent turn starts, the core mod prints an `OPTION_OFF` line for quick movement or quick combat when either is off, and the bridge logs it as an `option_off` warning. The turn plays anyway. The resync runs the same check, because after a load the turn event may not fire.

The step also made `--mcp` skip the model picker and play no agent turns, because the MCP client plays them.

On 2026-11-27, with both options off in a running game, the bridge logged both warnings before the turn line, once on connect and once after the end of turn 1. With `--mcp`, it asked for no model and made no model calls.

- The options the loop checks are in [design/agents/turn-loop/](../../../design/agents/turn-loop/README.md#game-options), and the `OPTION_OFF` line and the value the game returns in [design/core/mod/lines/turns.md](../../../design/core/mod/lines/turns.md#turn-events).
- The load that fired no turn event is in [findings/actions/end-turn.md](../../../findings/actions/end-turn.md#with-a-queued-move-that-stops-short).
- `--mcp` turning the agent loop off is in [design/agents/turn-loop/](../../../design/agents/turn-loop/turn-signal.md).

## Stopping and spending limits

Pull request: feat(core): add the stop key and spending limits.

Ctrl+C now cancels the running turns the way a game load does, waits for the Lua command in progress, logs `stopped` with the run's tokens and cost, and exits with code 0. A second Ctrl+C exits at once with code 1. `--turns <n>` stops the bridge the same way after the agents end n turns.

`limits` gained `tokensPerTurn`, `tokensPerRun`, `costPerTurn`, and `costPerRun`, each `-1` for no limit. A turn at its limit ends with `force`. A run at its limit, or a plan's usage limit, stops the bridge as Ctrl+C does.

The pull request also made an unset model price `-1`, with a blank price from an older file read as `-1`, and fixed the model menu, which drew a new copy on each key press when a row wrapped in a narrow terminal.

On 2026-11-27, the bridge executable passed each check in a running game:

1. Ctrl+C during the first model call of turn 1, on a ChatGPT plan, stopped the bridge 7 ms later, with no action and no end turn.
2. A restart after that stop played turn 1 again with the agent's memory kept, and ended it.
3. `--turns 2` exited after the agent ended turn 2, with exit code 0 and the 105,242 tokens of its seven calls.
4. `tokensPerRun: 1000` stopped the run after the first call, at 14,806 tokens, with no tool call and no end turn.
5. `costPerRun: 0.0005`, on Claude Haiku 5.5 in the API key mode, stopped the run after the first call, at $0.0028.

- The stop key, the turn count, the spending limits, and resuming are in [design/agents/turn-loop/stopping.md](../../../design/agents/turn-loop/stopping.md), and the turn limits they join in [design/agents/turn-loop/failure-handling.md](../../../design/agents/turn-loop/failure-handling.md).
- The `limits` fields, the price's `-1`, and their defaults are in [design/core/bridge/settings.md](../../../design/core/bridge/settings.md), and the menu's wrapped rows in [design/core/picker/terminal-menus.md](../../../design/core/picker/terminal-menus.md).
