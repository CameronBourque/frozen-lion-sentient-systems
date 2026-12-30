# Skill measure

How strong the agent's play is, from the [metrics line](metrics-line.md), and how reliable, from the log, apart from the sweat level targets. Each game gets a baseline that later runs and other models compare with.

The [targets](measures.md#targets) judge an agent by its distance from its sweat level's band, so a balanced agent far ahead of every rival misses its target. The skill measure judges only strength. Higher is better on every measure, whatever the sweat level.

## Reference players

The agent is compared with every other living major player on the same turn. A player that is gone by a turn drops out of that turn's numbers.

The agent is left out of its own reference group. If the agent were in the group, its own number would move the median it is measured against, and a ratio to the leader would stop at 1 when the agent leads. Without the agent, a ratio above 1 shows how far ahead the agent is.

In phase 2 the other players are all native AI. In a game with several agents, the other agents are in each agent's reference group too.

The comparison only holds between runs on the same preset and seeds. The native AI's bonuses at higher difficulties skew every ratio, as [measures.md](measures.md#relative-measures) says.

## Snapshot turns

The evaluator takes the measures at each game turn that is a multiple of 10, and at the last turn of the game. Two runs on the same preset start on the same turn, so their snapshots compare turn for turn.

The snapshots use the game's turn number, with no change for game speed, because runs on different speeds aren't compared.

Every 10 turns gives a curve that shows where the agent fell ahead or behind, and a short test run still gets a few snapshots. The report's JSON holds every snapshot. Its Markdown table shows every 50th turn and the last turn, so a full game stays about 10 rows.

The game's turns are the ones with metrics lines and the ones the agent ended, from its `turn_ended` records, so a last turn that stopped before its end still counts.

The snapshots start at the first multiple of 10 at or after the log's first turn, so a log that starts after a load still lines up with other runs.

For each turn and point, the evaluator reads the latest write, as [metrics-line.md](metrics-line.md#turns-and-failures) says. The last snapshot reads the `final` lines, so it holds the numbers after the agent played. A last turn with no `final` lines, and every other snapshot, reads the `start` lines.

## Measures

The evaluator computes these measures for the agent at each snapshot turn:

- **Score rank.** The agent's place in score among all the living major players, with 1 the highest.
- **Score ratio.** The agent's score over the highest score among the reference players.
- **Science ratio.** The agent's science per turn over the reference players' median.
- **Culture ratio.** The agent's culture per turn over the reference players' median.
- **Production ratio.** The agent's production per turn, summed over its cities, over the reference players' median.
- **Cities.** The agent's number of cities, and that number over the reference players' median.
- **Population.** The agent's total population, and that number over the reference players' median.

The score is the one from the start of the turn, as the metrics line records it. The yields are the rounded numbers that the line holds.

Players with the same score share a place, so two players tied for the lead both rank 1. The median of an even number of players is the mean of the two middle numbers.

`measureGame` in `src/evaluation/measures.ts` computes the measures. Each ratio is a rule in its table, with the number it reads and whether it compares with the highest or the median.

Cities and population carry the raw count beside the ratio. The count is easy to read on its own, and the ratio still compares when the map size or the player count changes.

## Missing numbers

A measure is left out of a snapshot, and the report marks it missing, in these cases:

- The reference players' median or highest number is 0, such as culture in the first turns.
- The game has no metrics lines for that turn, because the bridge logged `metrics_failed`.
- No other major player is alive. The city and population counts still count, and the rank and the ratios are missing.
- The agent has no metrics line for that turn.
- The game has no metrics file.

The other measures of that snapshot still count, so one missing number doesn't drop the whole turn.

## Reliability

The report holds the agent's reliability numbers beside the measures, for the whole game and for each snapshot's window. [reliability.md](reliability.md) says how they're computed.

## State size

The report holds the state's size at each snapshot, in bytes and in tokens, and each model's tokens per byte. [state-size.md](state-size.md) says how they're computed.

## Report

`npm run evaluate -- <log file or folder>...` reads one game's log files and the `.metrics.jsonl` file with the same name as each. A folder stands for every `.log` file in it.

The bridge starts a new log file at each start and each load, so a game that spans a restart or a load has several. The files don't say which game they belong to, so you name them. Name only one game's files, or move them into a folder of their own.

The evaluator joins the files in the order of each file's first record. A file with no timed record goes last. A turn replayed in a later file then replaces the earlier try, as it does within one file.

The report goes next to the earliest log file, as `<name>.evaluation.json` and `<name>.evaluation.md`, and a rerun replaces both.

A relative path is read from the folder `npm` was started in, so a path from the repo root works.

`writeReport` in `src/evaluation/report.ts` builds and writes the report, and `scripts/evaluate.ts` only prints its warnings and the files it wrote.

The agent's player is the `player` of the log's `turn_ended` records, because the metrics lines don't mark which player is the agent. A log with no `turn_ended` record has no agent to measure, so the command writes no report and exits with code 1 and a message that says why.

A game with no metrics file still gets a report. The command warns, marks every measure missing, and writes the reliability numbers. A log file with no metrics file gets a warning, and the other files' metrics still count.

`readGame` in `src/evaluation/read-game.ts` reads the files. A line that isn't JSON, or a record that doesn't match its schema, is skipped with a warning that names the file and the line.

The log records are checked with the schemas in `src/log-events.ts`, which the code that writes them uses too, and the metrics lines with `METRICS_LINE` in `src/metrics/metrics-file.ts`.

If more than one player ends turns, the evaluator measures the first and warns.

`readGame` keeps the records of the measured agent and those that name no player, so no measure mixes two agents.

The JSON file holds these fields:

- `game`, the earliest log file's name, and `player`, the agent's player ID,
- `logs`, each log file in the order it was read, with its path from the report's folder, the time of its first record, and the first and last turn the agent ended in it,
- `models`, the model IDs from the `model_call` records,
- `lastTurn`, the game's last turn, which is the last snapshot's turn,
- `snapshots`, one for each snapshot turn, each with its `turn`, its `measures`, the `reliability` numbers of its window, and its `state`, with its bytes, its tokens, and each section's, largest first,
- `reliability`, the numbers for the whole game,
- `tokenFits`, each model's [state size](#state-size) line in each run mode, with its turn messages, its fixed tokens, and its tokens per byte,
- `warnings`, the lines the evaluator skipped and the files it couldn't read, which the command prints too.

A missing number is `null`. Each snapshot and each `reliability` has a `missing` list that names each missing number and its reason, such as `median is 0` or `no metrics lines`.

The Markdown file starts with the game, the player, the models, and the last turn. A table of the measures follows, with the rows that [snapshot turns](#snapshot-turns) names, and a table of the reliability numbers for the whole game.

A table of the models follows, with each model's calls, turns, and tokens and cost per turn.

The state size section follows, with a table of each model's line and a table of the state's bytes, its tokens, and its 3 largest sections in bytes.

That table has the same turns as the measures table. A table of the log files ends the report, with each file's start and turns, so a gap between runs shows there. A missing number shows as `missing`.

Only the Markdown rounds. The ratios have 2 decimals, the failed action rate is a percentage with 1 decimal, the tokens per byte have 3 decimals, the counts, bytes, and tokens are whole numbers, and the cost is in dollars with 3 decimals. The JSON keeps every digit.

## Open questions

- Could a native AI play the agent's own slot on the same preset and seeds, as a reference run? Its skill measure would show what a native AI gets from the same start. The AI's choices may change the game's random rolls, so the two games may part ways early.

## Decisions

| Decision | Reason |
| --- | --- |
| The agent is compared with every other living major player, without itself | The agent's own number would move the median, and a ratio above 1 shows how far the agent leads |
| The measures take no account of the sweat level | The skill measure judges strength, and the targets judge the distance from a band |
| Snapshots every 10 turns and at the last turn, with no change for game speed | A curve shows where the agent fell behind, and runs only compare on the same preset |
| The last snapshot reads the `final` lines, and the others the `start` lines | The last turn's numbers after the agent played are the ones the bridge stops on. The others compare at the same point of each turn |
| The Markdown table shows every 50th turn, and the JSON every snapshot | The table stays short enough to read, and the JSON keeps the curve |
| Cities and population carry both the count and the ratio | The count reads on its own, and the ratio compares across map sizes |
| A ratio with a median or highest number of 0 is left out and marked missing | Dividing by 0 gives no number, and the rest of the snapshot still counts |
| The report goes next to the game's earliest log file, as JSON and as Markdown | The game's files stay in one place, and a game with one log file gets the same name as before. The JSON is for code that compares runs, and the Markdown is for a person |
| You name a game's log files, and the evaluator joins them in the order they started | No file says which game it belongs to, and a replayed turn has to come after its first try |
| A gap between log files gets no note of its own | The log files table shows each file's start and turns, so a gap already shows |
| The agent's player comes from the `turn_ended` records | The metrics lines list every player the same way, and only the agent ends turns through the bridge |
| `readGame` picks out the agent's records, not each measure | A measure with a check of its own can miss an event, and then counts another agent's records |
| A missing number is `null` with a reason, and the report is still written | One missing number or file doesn't hide the rest of the game |
| Players with the same score share a place in score | A tie for the lead is still the lead, so the rank doesn't depend on the order of the lines |
| A bad line in the log or the metrics file is skipped with a warning | A game that crashes mid-write can leave a cut-off last line, and one bad line shouldn't stop the report |
