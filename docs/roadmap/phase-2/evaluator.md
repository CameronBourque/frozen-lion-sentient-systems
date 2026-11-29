# Evaluator

Add `npm run evaluate`, which turns a game's metrics lines and log into the [skill measure](../../design/evaluation/skill-measure.md) report, so the smoke test and the MVP gate each record a baseline. The design is in [evaluation/skill-measure.md](../../design/evaluation/skill-measure.md). Part of [phase 2](README.md).

## Tasks

1. **Game data.** Add `src/evaluation/`, which reads one game's `.metrics.jsonl` file and the bridge's log, and checks each metrics line with the metrics schema. Test it with a fixture game. Commit: `feat(core): read a game's metrics and log`.
2. **Skill measures.** Compute the skill measures at each fixed turn that the game reached and at its last turn. Commit: `feat(core): compute the skill measures`.
3. **Turn-start metrics.** Write the metrics lines at the start of each agent turn, so a game starts from turn 1, and once more when the bridge stops. Each line names its `point`, `start` or `final`, and the `time` of its write. Commit: `feat(core): write the metrics at the start of each turn`.
4. **Metrics writes.** Keep only the latest write of each turn and point, so a replayed turn drops a player who left, and read the last snapshot from the `final` lines. Commit: `fix(core): keep the latest metrics write of each turn`.
5. **Reliability.** Compute the reliability numbers from the log. Commit: `feat(core): compute the agent's reliability numbers`.
6. **Report.** Add `npm run evaluate -- <game>`, which writes the report as JSON and as a Markdown table next to the game's log file. Commit: `feat(core): add the evaluation report`.

## Done when

`npm run evaluate` on a running game of 10 or more agent turns writes both files, and the agent's score rank on the last turn matches the **Score** tab.

## Record

- The command, where the report goes, and any measure the data can't give, in [evaluation/](../../design/evaluation/README.md).
