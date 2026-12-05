# MVP gate

Pass the gate: one agent plays a full single-player game on the MVP gate preset with no manual help. Measure the state size and the cost of the game. Part of [phase 2](README.md).

## Tasks

1. **Measure the state.** Log the state size in bytes and in tokens on each turn, with each section's share. Open this commit as its own PR. Commit: `feat(core): log the state size per turn`.
2. **Game over metrics.** Find which game event fires on a victory and on a loss, in a live game, and have the core mod print a line on it.

   The bridge writes the `final` metrics lines on that line, so a game that ends while the bridge runs keeps its last turn. Open this commit as its own PR. Commit: `feat(core): write the final metrics when the game ends`.
3. **Run.** Start the preset with `npm run preset -- mvp-gate`, and let the agent play until the game ends in a victory or a loss.

   Set `limits.costPerRun`, or `limits.tokensPerRun` on a plan, from the [smoke test's](../../findings/agent-runs/smoke-test.md#play) cost per turn, so a broken turn can't spend the whole budget. Autosave is on every turn, so a crash can resume from the last save. A resume needs no help beyond loading that save. Commit nothing yet.
4. **Fix.** For each turn that hits a limit or logs an `ERROR`, fix the cause in its own `fix:` PR. Rerun from the autosave before the bug. Commit: `fix(core): <the bug>`, one per bug.
5. **Trim.** If the state makes turns slow or costly, trim the largest sections, and move facts that `read_civilopedia` can give out of the state. See [state size](../../design/testing.md#state-size). Open each trim as its own PR. Commit: `feat(core): trim the state`.
6. **Results.** Record the game: the turns played, how it ended, the state size per era, the time per turn, the tokens and cost per turn, the total cost, and the [evaluator](../../design/evaluation/skill-measure.md#report)'s report as the baseline for phase 5. Commit: `docs: record the MVP gate results`.

## Done when

The agent finishes a full game on the MVP gate preset with no manual help, and the total cost is recorded.

## Record

- The game's end events, and how the core mod reads them, in [findings/state/victories/](../../findings/state/victories/README.md).
- The game's numbers and its evaluation report, in `docs/findings/agent-runs/mvp-gate.md*`.
- The state size and any trims, in [testing.md](../../design/testing.md#state-size) and [design/core/mod/state.md](../../design/core/mod/state.md).
- The cost per game, for the mod description, in [distribution.md](../../design/distribution.md#decisions).
