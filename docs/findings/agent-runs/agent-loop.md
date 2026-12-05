# Agent loop runs

Status: confirmed. Two runs of the phase 2 agent loop, played in a running game on Windows.

How the bridge's agent loop plays the game with no one prompting it: what the model called each turn, what it cost in tokens and plan usage, and how the loop handled cancelled ends and loads during the agent's turn.

## Questions

- Why do most calls of a turn on a ChatGPT plan read nothing from the prompt cache, when each call starts with the same system prompt and turn message? The [smoke test](../../roadmap/phase-2/smoke-test.md) measures the cost per turn.
- Does the agent read the state at the start of every turn when no one prompts it? In the second [Claude Code gate run](claude-code-gate.md#second-run), it skipped `get_state` on 3 of 11 prompts and called `end_turn` to find the blockers. The [agent loop](../../design/agents/turn-loop/README.md#one-turn) reads the state for it.
- Does `GAME_READY` always carry one turn less than the turn that starts after the load, and why? The end turn run saw it on two loads.

## What we know now

### Agent loop run

The bridge executable played with no one prompting it, for the [agent loop](../../roadmap/phase-2/done/turn-loop.md#agent-loop) step's check. It ran from a folder with no `knowledge` folder, and read its 3 knowledge files from the executable.

The model was `gpt-6.2-sol` on a ChatGPT plan, in the subscription token mode, with the provider's default effort. The game was a saved game on turn 1.

The turn signal started turn 1 when the bridge connected, through the resync. The model founded Rome, wrote its plan, set production and research, moved its warrior, recorded a decision, and ended the turn in 28 s, with 8 model calls. Each action in the log had its reason.

The next `AGENT_TURN` came 0.5 s after each end turn, so the bridge played on until it was stopped. On turn 2 the model recorded the result of turn 1's decision. On turn 5, `end_turn` came back blocked by a unit that needed orders, and the model was called again with the reason.

The first call of a turn sent about 14,000 input tokens. Each later call in the turn sent the same start plus the new calls and results, up to about 18,500. Only 4 of the 24 calls read from the provider's prompt cache, 9,216 tokens each, and none of the calls on turn 1 did.

The run used 10% of a ChatGPT Plus plan's 5-hour limit and 2% of its weekly limit, as the plan's usage page showed after it. Nothing else used the plan in that 5-hour window, and an earlier `npm run ask` check moved neither limit.

At that rate, the 5-hour limit holds about 50 turns like these, and the weekly limit about 250. Later turns hold more state, so they cost more.

### End turn run

The bridge executable played turn after turn, for the [end turn](../../roadmap/phase-2/done/turn-loop.md#end-turn) step's check. It ran from an empty folder with `logLevel: debug`, on the same model, plan, and effort as the agent loop run, and the same saved game.

It ended turns 1 to 10 in a row with no help, with 41 model calls, 48 tool calls, and 38 actions, each with its reason. No record was a warning or an error.

The game cancelled the end of turns 5 and 7, and sent `AGENT_TURN 0 again` 0.5 s after each. Each time the model gave the warrior new orders and ended the turn again, and only one new turn followed.

One `get_choices` call failed on turn 1, right after the model founded Rome, with city ID 1. Rome's ID was 65536.

The `found_city` result said only that the game took the request, and the turn's state was read before Rome existed, so the model had to guess. Its next call left out the city and went through, and later turns used Rome's ID from the state.

The calls sent about 691,000 input tokens and 2,300 output tokens. 13 of the 41 calls read from the prompt cache, 123,000 tokens in all. The run used 16% of the 5-hour plan limit and 2% of the weekly one. At that rate, the 5-hour limit holds about 60 turns like these.

Two loads during the agent's turn then checked the [game load](../../design/agents/game-load.md). In the first, the game stopped answering about a minute before `GAME_READY`, from when the load began. Each tool call waited out the tuner's 10 s timeout and failed, and the model was called again after each failure.

7 model calls, about 150,000 input tokens, went to a game that didn't answer, before the cancel came.

A second load spent 2 more calls, about 43,000 tokens. Both loads used 9% of the 5-hour limit and 1% of the weekly one, with the turns played after them. The cancel itself worked each time: `turn_cancelled` came right after `GAME_READY`, and the turn after the reconnect played normally.

The [silent game](../../design/agents/game-load.md#silent-game) wait came from that run.

In the rerun, the agent ended turn 9, and during turn 10 the person loaded the autosave of turn 9. A `set_civic` call timed out, the turn logged `game_silent`, and no model call went out until `GAME_READY` cancelled the turn. The agent then played turn 9 again and ended it.

`GAME_READY` carried one turn less than the state in two loads. One said turn 9 before turn 10 played, and the rerun said turn 8 before turn 9 played. The bridge doesn't use that turn for anything yet.

## Method

The agent loop run started the bridge executable with `--config` and the saved game loaded, picked the subscription token mode in the picker, and stopped the bridge with Ctrl+C. Its counts come from the bridge log's `model_call`, `action`, and `turn_ended` records.

The end turn run ran the bridge executable from an empty folder with `logLevel: debug`, started before the game, and loaded the saved game.

Each load used the game's own load menu during the agent's turn. Its counts come from the `model_call`, `tool_call`, `action`, `turn`, `turn_ended`, `turn_cancelled`, and `game_silent` records.

## Results

- **Agent loop run.** Turns 1 to 5 with no prompts, 24 model calls, 19 actions with a reason, 4 turns ended, no warnings or errors, and 10% of the 5-hour plan limit and 2% of the weekly one. Run on Windows on 2026-11-26.
- **End turn run.** Turns 1 to 10 in a row with no help, 41 model calls, 38 actions with a reason, 2 ends that the game cancelled and the agent ended again, no warnings or errors, and 16% of the 5-hour limit and 2% of the weekly one.

  Two loads mid-turn cancelled the turn, and after the silent game wait, no model call went to a game that didn't answer. Run on Windows on 2026-11-26.

Date checked: running game on Windows on 2026-11-26.
