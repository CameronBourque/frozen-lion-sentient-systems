# Unused run code

Every runner returns a `spend` that nothing reads.

This debt blocks no phase or step. Pick it up with any change to the runners.

## Now

- `RunnerResult` in `packages/core/bridge/src/agents/runners/shared.ts` has `spend`, and each of the three runners returns `run.tally.spend`. `runInTime` in `src/agents/loop.ts` reads only `end`. The only reader is a test in `test/agents/runners/end-turn-only-runner.test.ts`.
- The **Agent SDK** mode is off in releases through `CLAUDE_AGENT_SDK_ENABLED` in `src/model/providers/anthropic.ts`, until Anthropic approves the sign-in. That switch is a decision, not unused code, as [anthropic-agent-sdk-runner.md](../design/core/anthropic-agent-sdk-runner.md) says.

## Proposal

Remove `spend` from `RunnerResult`, so `runTurn` returns the turn's end. A report of spend per turn reads the `model_call` log records, which hold each call's tokens and cost as their own fields.

## Tasks

1. Remove `spend` from `RunnerResult` and the three runners, and update the test that reads it.

## Done when

`RunnerResult` holds only what the loop reads, and the tests pass.
