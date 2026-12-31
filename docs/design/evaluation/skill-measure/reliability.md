# Reliability

How cleanly the agent played its turns, from the [agent numbers](../README.md#agent-numbers) in the game's log. The [report](report.md) holds these numbers beside the measures of strength.

## Numbers

The evaluator reads them from these log events, for each agent's player:

- **Failed action rate.** The `action` records with `ok` false, over all the agent's `action` records. A blocked `end_turn` counts as a failed action, as [failure-handling.md](../../agents/turn-loop/failure-handling.md) says.
- **Forced turns.** The number of `turn_forced` records, with a count for each `limit`.
- **Stopped turns.** The number of `turn_stopped` records, which include a stop at a [spending limit](../../agents/turn-loop/stopping.md).
- **Tokens per turn.** The input and output tokens of the `model_call` records, over the turns that ended. The input tokens count cached ones too.
- **Cost per turn.** The `cost` of the `model_call` records, over the turns that ended.
- **Models.** For each model, its calls, the turns it made calls in, and its tokens and cost per turn over those turns, so a run that changes model shows what each one used.

A turn that ended is a game turn with a `turn_ended` record. A turn that the game starts again counts once, and so does a turn played again after a load.

`measureReliability` in `src/evaluation/reliability.ts` computes the numbers.

## Records and turns

The records carry no turn, so each belongs to the agent's next `turn_ended` record. A turn that the game starts again, after it cancels the end turn, logs `turn_ended` twice, so its records run to its last one and the whole turn counts together.

The turns played before a load still count, as the agent played them. A turn that a load cancels gives its records to the next turn that ends.

The records after the last `turn_ended` belong to a turn that never ended, such as one that stopped. Its actions and its forced and stopped turns count, and its model calls stay out of the tokens and cost per turn.

Each `model_call` record names its `player`, so the calls of an agent that plays at the same time stay out. One from an older log names none, and counts for every agent in the log.

## Windows

The evaluator gives each number for the whole game, and for the window of each [snapshot turn](report.md#snapshot-turns): the sum of the turns after the snapshot turn before it, up to its own. So the reliability numbers line up with the measures. The records of a turn that never ended go to the last window.

A turn that a load undid can be later than the last snapshot, such as turn 20 in a report that ends at turn 15. So can a turn played after the [checkpoint that the report ends at](../branch.md#end).

Such a turn counts only in the whole game's numbers. An undone turn that the agent played again counts in its window, with both tries.

## Missing numbers

The `action` and `model_call` records are at the `decisions` level, which is the default [log level](../../core/bridge/logs.md). A log with neither, such as one at `info` or quieter, marks the failed action rate and the tokens and cost per turn missing, as missing data would be in a production service's logs.

A window with no `action` records marks its failed action rate missing. A range with no turn that ended marks its tokens and cost per turn missing.

A model with no price logs no `cost`, as on a [subscription plan](../../core/run-modes/subscription-token.md). If any call in a range has no price, the cost per turn is missing, and the tokens and each priced model's cost still show.

## Decisions

| Decision | Reason |
| --- | --- |
| The reliability numbers come from the log's `action`, `turn_forced`, `turn_stopped`, `model_call`, and `turn_ended` records | The bridge already writes them at the default level, so no new logging is needed |
| Each reliability number is given for the game and for each snapshot's window | The windows line up with the snapshots, so a rise in failures shows beside the measures of the same turns |
| Cost per turn counts only the turns that ended | A stopped or cancelled turn plays again, and its calls add to the turn that ends |
| Each record belongs to the agent's next `turn_ended` record, and a turn's records run to its last one | The records carry no turn, and a turn that the game starts again counts as one whole turn |
| A log with no `decisions` records marks those numbers missing | A count of 0 would read as a clean game, when the log only left the records out |
| A call with no price marks the cost missing, and each model gets its own numbers | A sum of only the priced calls would read low, and the numbers by model still show what each priced model cost |
