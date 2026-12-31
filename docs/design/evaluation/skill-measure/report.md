# Report

The report that `npm run evaluate` writes for one game: how it reads the game's files, the turns it takes snapshots at, and what its JSON and Markdown files hold.

## Files read

`npm run evaluate -- <log file or folder>... [--at <checkpoint ID or latest>] [--list]` reads one game's log files and the `.metrics.jsonl` file with the same name as each. A folder stands for every `.log` file in it.

The bridge starts a new log file at each start and each load, so a game that spans a restart or a load has several. The files don't say which game they belong to, so you name them. Name only one game's files, or move them into a folder of their own.

The evaluator joins the files in the order of each file's first record. A file with no timed record goes last. A turn replayed after a load can be in a later file, and [branch.md](../branch.md) says which try counts.

A relative path is read from the folder `npm` was started in, so a path from the repo root works.

`writeReport` in `src/evaluation/report.ts` builds and writes the report, and `scripts/evaluate.ts` only prints its warnings and the files it wrote.

The agents are the players with a `turn_ended` record in the log, because the metrics lines don't mark which players are agents. The evaluator measures each of them.

A log with no `turn_ended` record has no agent to measure, so the command writes no report and exits with code 1 and a message that says why.

A game with no metrics file still gets a report. The command warns, marks every measure missing, and writes the reliability numbers. A log file with no metrics file gets a warning, and the other files' metrics still count.

`readGame` in `src/evaluation/read-game.ts` reads the files. A line that isn't JSON, or a record that doesn't match its schema, is skipped with a warning that names the file and the line.

The log records are checked with the schemas in `src/log-events.ts`, which the code that writes them uses too, and the metrics lines with `METRICS_LINE` in `src/metrics/metrics-file.ts`.

`readGame` gives each agent its own records and those that name no player, so no measure mixes two agents. The metrics lines, the log files, and the warnings belong to the game, and the agents share them.

## Snapshot turns

The evaluator takes the measures at each game turn that is a multiple of 10, and at the last turn of the game. Two runs on the same preset start on the same turn, so their snapshots compare turn for turn.

The snapshots use the game's turn number, with no change for game speed, because runs on different speeds aren't compared.

Every 10 turns gives a curve that shows where the agent fell ahead or behind, and a short test run still gets a few snapshots. The report's JSON holds every snapshot. Its Markdown table shows every 50th turn and the last turn, so a full game stays about 10 rows.

The game's turns are the ones with metrics lines and the ones that any agent ended, from the `turn_ended` records, so a last turn that stopped before its end still counts. Only the turns of the [report's branch](../branch.md) count.

Every agent has the same snapshot turns, so their numbers line up. An agent that is defeated has its measures missing from then on.

The snapshots start at the first multiple of 10 at or after the log's first turn, so a log that starts after a load still lines up with other runs.

For each turn and point, the evaluator reads the write that [branch.md](../branch.md#what-counts) says. The last snapshot reads the `final` lines, so it holds the numbers after the agent played. A last turn with no `final` lines, and every other snapshot, reads the `start` lines.

## Reliability

The report holds each agent's reliability numbers beside the measures, for the whole game and for each snapshot's window. [reliability.md](reliability.md) says how they're computed.

## State size

The report holds the size of each agent's state at each snapshot, in bytes and in tokens, and each model's tokens per byte. [state-size.md](state-size.md) says how they're computed.

## Files written

The report goes next to the earliest log file, as `<name>.evaluation.json` and `<name>.evaluation.md`, and a rerun replaces both. With `--at`, the names are `<name>.<checkpoint ID or latest>.evaluation.json` and the same with `.md`.

The JSON file holds these fields:

- `game`, the earliest log file's name,
- `checkpoint`, the ID of the [checkpoint](../branch.md#end) that the report ends at, or `null` in a game from before the IDs,
- `logs`, each log file in the order it was read, with its path from the report's folder, the time of its first record, and the first and last turn that an agent ended in it,
- `lastTurn`, the game's last turn, which is the last snapshot's turn,
- `agents`, one for each agent, in the order of their player IDs,
- `warnings`, the lines the evaluator skipped and the files it couldn't read, which the command prints too.

Each agent holds these fields:

- `player`, its player ID,
- `models`, the model IDs from its `model_call` records,
- `snapshots`, one for each snapshot turn, each with its `turn`, its `measures`, the `reliability` numbers of its window, and its `state`, with its bytes, its tokens, and each section's, largest first,
- `reliability`, the numbers for the whole game,
- `tokenFits`, each model's [state size](#state-size) line in each run mode, with its turn messages, its fixed tokens, and its tokens per byte.

A missing number is `null`. Each snapshot and each `reliability` has a `missing` list that names each missing number and its reason, such as `median is 0` or `no metrics lines`.

The Markdown file starts with the game, the player, the models, the last turn, and the checkpoint. A table of the measures follows, with the rows that [snapshot turns](#snapshot-turns) names, and a table of the reliability numbers for the whole game.

A table of the models follows, with each model's calls, turns, and tokens and cost per turn.

The state size section follows, with a table of each model's line and a table of the state's bytes, its tokens, and its 3 largest sections in bytes.

That table has the same turns as the measures table.

In a game with several agents, the file starts with the game, the last turn, and a table that compares the agents. Each agent then has a section with its models and the tables above.

The table has a row for each agent: its last score rank, its failed action rate, its forced turns, and its tokens and cost per turn. The rank comes from the last snapshot that has one, and the row names that snapshot's turn.

A table of the log files ends the report, with each file's start and turns, so a gap between runs shows there. A missing number shows as `missing`.

Only the Markdown rounds. The ratios have 2 decimals, the failed action rate is a percentage with 1 decimal, the tokens per byte have 3 decimals, the counts, bytes, and tokens are whole numbers, and the cost is in dollars with 3 decimals. The JSON keeps every digit.

## Decisions

| Decision | Reason |
| --- | --- |
| Snapshots every 10 turns and at the last turn, with no change for game speed | A curve shows where the agent fell behind, and runs only compare on the same preset |
| The last snapshot reads the `final` lines, and the others the `start` lines | The last turn's numbers after the agent played are the ones the bridge stops on. The others compare at the same point of each turn |
| The Markdown table shows every 50th turn, and the JSON every snapshot | The table stays short enough to read, and the JSON keeps the curve |
| The report goes next to the game's earliest log file, as JSON and as Markdown | The game's files stay in one place, and a game with one log file gets the same name as before. The JSON is for code that compares runs, and the Markdown is for a person |
| You name a game's log files, and the evaluator joins them in the order they started | No file says which game it belongs to, and the last metrics line has to be the one that the game finished on |
| A gap between log files gets no note of its own | The log files table shows each file's start and turns, so a gap already shows |
| The agents come from the `turn_ended` records | The metrics lines list every player the same way, and only an agent ends turns through the bridge |
| One report covers every agent, and `agents` is a list even with one | Each agent is compared with the others on the same turn, and code that reads the JSON handles one shape |
| The snapshot turns come from the game, not from each agent | The agents' numbers line up turn for turn, even after one is defeated |
| The table of agents shows the last score rank that each one had, with its turn | A defeated agent has no rank at the last turn, and the turn shows how old its rank is |
| `readGame` picks out each agent's records, not each measure | A measure with a check of its own can miss an event, and then counts another agent's records |
| A missing number is `null` with a reason, and the report is still written | One missing number or file doesn't hide the rest of the game |
| A bad line in the log or the metrics file is skipped with a warning | A game that crashes mid-write can leave a cut-off last line, and one bad line shouldn't stop the report |
