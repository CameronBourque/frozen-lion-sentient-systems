# Unused run code

The **Run mode** menu lists a CLI mode that no provider has, and every runner returns a `spend` that nothing reads.

This debt blocks no phase or step. Pick it up with any change to the run modes or the runners.

## Now

- `RUN_MODES` in `packages/core/bridge/src/model/providers/provider.ts` lists `cli`. No provider in `src/model/providers/` has a `cli` mode, so `askRunMode` in `src/model/picker.ts` always shows it as "CLI (not available yet)".
- `MODEL` in `src/config.ts` builds its `mode` enum from `RUN_MODE_NAMES`, so the config file accepts `mode: cli`. `test/model/client.test.ts` lists `cli` among the modes.
- `RunnerResult` in `src/agents/runners/shared.ts` has `spend`, and each of the three runners returns `run.tally.spend`. `runInTime` in `src/agents/loop.ts` reads only `end`. The only reader is a test in `test/agents/runners/end-turn-only-runner.test.ts`.
- The **Agent SDK** mode is off in releases through `CLAUDE_AGENT_SDK_ENABLED` in `src/model/providers/anthropic.ts`, until Anthropic approves the sign-in. That switch is a decision, not unused code, as [anthropic-agent-sdk-runner.md](../design/core/anthropic-agent-sdk-runner.md) says.

## Proposal

Remove `cli` from `RUN_MODES` and from the tests, and add it back with its first provider. [run-modes.md](../design/core/run-modes.md) keeps the CLI mode as a planned mode, with no menu row until then. Remove `spend` from `RunnerResult`, so `runTurn` returns the turn's end.

## Questions

- Does a saved config file with `mode: cli` need a migration, or does the error that names the field suffice, since no release could play in it?
- Does a planned report, such as spend per turn, need `spend` back? The `model_call` log records already hold each call's tokens and cost.

## Done when

The menu lists only run modes that a provider has, `RunnerResult` holds only what the loop reads, and the tests pass.
