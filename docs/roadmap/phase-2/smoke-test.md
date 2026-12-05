# Smoke test

Run one agent through the smoke test preset to find the bugs that stop a game before the MVP gate costs a full game. Part of [phase 2](README.md).

## Tasks

1. **Run.** Set `logLevel: debug` and a run [spending limit](../../design/agents/turn-loop/stopping.md), `tokensPerRun` or `costPerRun`, since the limits start at `-1`, which is no limit. Start the preset with `npm run preset -- smoke`.

   If the run limit stops the bridge, check the cost per turn in the log, raise the limit, and start the bridge again. If the plan's usage limit stops it, start it again once the limit resets. Both are pauses, not manual help.

   Let the agent play to turn 100 with no manual help. If it gets there, let it keep playing until it stops or the game ends. Commit nothing yet.
2. **Fix.** For each turn that hits a limit, logs an `ERROR`, or needs a click, fix the cause in its own `fix:` PR.

   After each fix, load the autosave from the turn before the bug and start the bridge again, instead of running the preset from turn 1. Run it from turn 1 again only when a fix changes how the early turns play. Commit: `fix(core): <the bug>`, one per bug.
3. **Results.** Record the run that passes, with the turns played and why it stopped, the actions per turn, the time per turn, and the cost.

   List each pause and each load from an autosave, with the fix before it. Run the [evaluator](../../design/evaluation/skill-measure.md#report) on it, and record its report as the first baseline. Commit: `docs: record the smoke test`.

## Done when

The agent plays the smoke test preset to turn 100 or later with no manual help, no `ERROR` lines, and no turn that hits a limit.

## Record

- The run's numbers and its evaluation report, in `docs/findings/agent-runs/smoke-test.md*`.
- Any new limit defaults, in [turn-loop/](../../design/agents/turn-loop/README.md).
- The measured tokens and cost per turn, as a guide for setting the spending limits, in [settings.md](../../design/core/settings.md).
