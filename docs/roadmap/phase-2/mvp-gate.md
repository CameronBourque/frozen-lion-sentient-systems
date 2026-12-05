# MVP gate

Pass the gate: one agent plays a full single-player game on the MVP gate preset with no manual help. Measure the state size and the cost of the game. Part of [phase 2](README.md).

## Tasks

1. **Measure the state.** On each turn the agent plays, log a `state_size` record with the state's bytes, the turn message's bytes, and each section's bytes, largest first, from `sectionSizes()` in `src/state/sizes.ts`.

   Define it in `src/log-events.ts`, so the evaluator can read it back. Open this commit as its own PR. Commit: `feat(core): log the state size per turn`.
2. **Report the state size.** In the [evaluator](../../design/evaluation/skill-measure.md#report), fit each turn's first `model_call` input tokens against its turn message's bytes, as a fixed part plus tokens per byte.

   Report the state's bytes and tokens at each snapshot, with its largest sections, and the tokens per byte. The tokens come from the model that played, so no tokenizer is needed. Open this commit as its own PR. Commit: `feat(core): report the state size in the evaluator`.
3. **Run.** Start the preset with `npm run preset -- mvp-gate`, and let the agent play until the game ends in a victory or a loss.

   Set `limits.costPerRun`, or `limits.tokensPerRun` on a plan, from the [smoke test's](../../findings/agent-runs/smoke-test.md#play) cost per turn, so a broken turn can't spend the whole budget. Autosave is on every turn, so a crash can resume from the last save. A resume needs no help beyond loading that save. Commit nothing yet.
4. **Fix.** For each turn that hits a limit or logs an `ERROR`, fix the cause in its own `fix:` PR. Rerun from the autosave before the bug. Commit: `fix(core): <the bug>`, one per bug.
5. **Trim.** If the state makes turns slow or costly, trim the largest sections, and move facts that `read_civilopedia` can give out of the state. See [state size](../../design/testing.md#state-size). Open each trim as its own PR. Commit: `feat(core): trim the state`.
6. **Results.** Record the game: the turns played, how it ended, the state size per era, the time per turn, the tokens and cost per turn, the total cost, and the [evaluator](../../design/evaluation/skill-measure.md#report)'s report as the baseline for phase 5. Commit: `docs: record the MVP gate results`.

## Done when

The agent finishes a full game on the MVP gate preset with no manual help, and the total cost is recorded.

## Record

- The game's end events, and how the core mod reads them, in [findings/state/victories/](../../findings/state/victories/README.md). Done in `feat(core): write the final metrics when the game ends`, before this step's run.
- The `state_size` record, in [logs.md](../../design/core/logs.md), and the state size report, in [skill-measure.md](../../design/evaluation/skill-measure.md#report).
- The game's numbers and its evaluation report, in [findings/agent-runs/mvp-gate.md](../../findings/agent-runs/mvp-gate.md).
- The state size and any trims, in [testing.md](../../design/testing.md#state-size) and [design/core/mod/state.md](../../design/core/mod/state.md).
- The cost per game, for the mod description, in [distribution.md](../../design/distribution.md#decisions).
