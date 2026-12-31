# State size

The state's size at each snapshot, in bytes and in tokens, from the `state_size` records that [logs.md](../../core/bridge/logs.md) describes. The [report](report.md) holds these numbers. `measureStateSize` in `src/evaluation/state-size.ts` computes them.

## Tokens per byte

The tokens come from the model that played, so the evaluator needs no tokenizer. It pairs each `state_size` record with the agent's first `model_call` after it, whose input tokens count the turn message and everything sent before it.

For each model in each run mode, a least squares line through those pairs gives a fixed part, the system prompt and the tools, and the tokens per byte of the turn message. Each model gets its own line, because models count tokens differently.

A `model_call` with no `mode`, from an older log, fits in a line of its own, and the report names its mode `unknown`.

- Every turn message counts toward the line, answer turns and turns started again included.
- A `state_size` with no `model_call` before the next one is skipped, as its turn stopped before it called the model.
- A line needs at least 2 turn messages with different sizes. With fewer, its fixed part and tokens per byte are missing.

Each snapshot reads the first `state_size` of its turn on the [branch that finished](../branch.md), outside an answer turn. It is the state as the turn began. Its tokens, and each section's, are its bytes times the tokens per byte of the model that read it.

A snapshot with no `state_size`, as in a log from before the record, has its bytes and tokens missing. One whose turn message no model call read, or whose model has no line, has only its tokens missing.

The Agent SDK runner logs a whole round of calls as one `model_call`, so its first record holds every call of the round, not one call's input. Its line measures a round per turn message, so it doesn't compare with the other run modes. Its own runs still compare with each other.

## Decisions

| Decision | Reason |
| --- | --- |
| The state's tokens come from a line through each turn message's bytes and its first call's input tokens, for each model | The model that played already counted the tokens, so no tokenizer is needed, and each model counts its own way |
| Each run mode gets its own line, and the Agent SDK's stays in the report | Its rounds make its line a different measure, but one that its own runs can compare. The mode on each `model_call` tells them apart |
