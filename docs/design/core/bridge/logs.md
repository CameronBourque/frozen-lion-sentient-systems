# Logs

How the bridge logs: one record for each line, log levels, the home folder hidden, and one JSON log file for each game. Part of the [bridge](README.md).

`src/main.ts` creates one `Logger`, from `src/log.ts`, and passes it to the code that logs. Each call builds a log record with `time`, `level`, `event`, `msg`, and any fields, such as `{ "level": "info", "event": "turn", "msg": "Player 0's turn started", "player": 0 }`.

`time` is UTC in ISO 8601 form. `event` is a fixed name for each kind of line, such as `connected`, `core_version`, `turn`, `bad_line`, or `core_error`, so a filter matches the name and not the message.

Every record about one agent holds its player ID in `player`, since several agents write to one log. A record without it is about the game or the bridge, except `action_done`, which holds only the token of the action's watch.

Each `action` record and each [note](#notes) also holds the agent's [name](../mod/game.md#name) in `playerName`, for the [feed](../bridge-window/page/feed/README.md). The bridge reads it at the start of each turn. When it can't, it logs a `name_unread` warning and keeps the last name.

The console prints the local time and `msg`, with `warning: ` or `error: ` in front, and sends warnings and errors to stderr. It prints through the console output, which holds the lines while a menu asks, as [console/limits-menu.md](../bridge-window/console/limits-menu.md#held-output) says.

- **Levels.** From quietest to noisiest, the levels are `error`, `warn`, `info`, `decisions`, and `debug`. `logLevel` in the config file names the noisiest level the logger writes, to the console and to the file alike.

  `src/log-levels.ts` holds the levels and their order, and imports nothing, so the bridge window's page bundles it.

  `decisions` holds each agent action and its reason, as an `action` record from the [MCP server](../mcp-server/tools.md), and each read, as a `read` record. It holds each of the agent's [notes](#notes) too. Until the config file loads, the logger writes at `decisions`.

  `debug` adds each tool call with its input and outcome, as a `tool_call` record, and the game's confirmation of each action, as an `action_done` record.
- **Event table.** The events that the [evaluator](../../evaluation/skill-measure/reliability.md) reads back are `turn_ended`, `checkpoint`, `state_size`, `action`, `model_call`, `turn_forced`, `turn_stopped`, and `metrics_failed`. The bridge window's [feed](../bridge-window/page/feed/README.md) reads back `action` and the [notes](#notes).

  `checkpoint` holds the [checkpoint ID](../../memory.md#checkpoint-ids) that the game's next save takes in `id`, and the ones before it on its branch in `before`, oldest first. The bridge logs one after each save and each win, with its ID in `before`.

  It logs one on each [connect](connect-and-load.md) too, with the IDs of the loaded save, and of the saves and wins since. The [evaluation](../../evaluation/branch.md) follows these IDs back through a game's branches.

  `state_size` comes before the model's first call on each turn the agent plays, answer turns and turns started again included.

  It holds the state's bytes as the model reads it, with the [tiles as rows](../../agents/prompt.md#tile-rows), the turn message's bytes, and each section's bytes, largest first, as [state size](../../testing.md#state-size) measures them. `again` or `answer` marks a turn of those kinds, so a report can keep one record for each turn.

  Each has an entry in `LOG_EVENTS` in `src/log-events.ts`, with its level and a zod schema of its fields, and its code writes it with `logEvent`. The types check each record's fields where it is written, and its readers parse the record with the same schema.
- **Record listeners.** `onRecord(listener)` calls a listener with each record that the logger writes, and its [place](#record-places), after it hides the home folder, so the bridge window's [feed](../bridge-window/page/feed/README.md) can pass the log to the window. It returns a call that removes the listener.
- **Home folder.** Before it writes a record, the logger replaces the user's home folder with `~` in `msg` and in every string field, such as `~\OneDrive\Documents\sentient-systems.yaml`. The match ignores case, and it only matches a whole folder name.
- **Log files.** The logger writes each record as one JSON line to `logs/<date>-<time>.log` in the config file's folder, such as `logs/2026-10-23-181911.log`, named by local time. The first file opens when the config file loads, so it holds the startup lines.

  Each load starts a new file on the `LOAD_READY` line of the [load signal](../mod/lines/load-and-end.md#load-signal), so a game's file begins at its loading screen. A reconnect doesn't start a file. The core mod prints `CORE_LOADED` early in a load, before `LOAD_READY`, so that record ends the old game's file.

  An exit to the main menu starts a new file on the [exit line](../mod/lines/load-and-end.md#exit-line), `GAME_EXIT`, so the game's file ends there, and the main menu's lines go to a file of their own until the next load.

  `readLine` in `src/events.ts` calls `chooseLogFile` before it logs a line, so the line that starts a new file is the first record in it. It calls `onEvent` after, so what the bridge does about a line, such as stopping a run on `GAME_EXIT`, is logged after the line.

  The [metrics lines](../../evaluation/metrics-line.md) go to a file next to each log file, with the same name and the ending `.metrics.jsonl`, such as `logs/2026-10-23-181911.metrics.jsonl`. The [replay data](../../evaluation/replay-data.md) goes beside them, ending in `.replay.json`.

  A config file that fails to load has no folder for logs, so its error goes to the console only. Each write is synchronous. If the folder or the file can't be written, the logger warns once and logs to the console only.

  When a new game starts, the bridge deletes the files of play that no save or win kept, as [log-cleanup.md](log-cleanup.md) says.

## Notes

Each call to a [memory tool](../mcp-server/tools.md) logs a note at `decisions`, with the tool's name in `tool`, the player in `player`, and its name in `playerName`. A tool that fails before it writes, such as one with no turn from the game, logs none.

| Event | Tool | Fields |
| --- | --- | --- |
| `plan` | `update_plan` | `plan` |
| `journal` | `add_journal_entry` | `turn`, `entry` |
| `decision` | `record_decision` | `turn`, `decision`, `reason`, and `id` once it is saved |
| `decision_result` | `record_result` | `id`, `result` |

`ok` says whether the note was saved to the agent's memory. A note that wasn't has `failure`, the same text the tool gives the model, such as a file that couldn't be written. A `decision_result` whose id no decision has fails too, since nothing was saved.

## Record places

A record's place is where the logger wrote its line: the log file's path and the byte offset where the line starts. The bridge window's [feed](../bridge-window/page/feed/pages.md#cursors) makes each record's cursor from its place, and reads the game's records back from it.

- **Offsets.** The logger takes the file's size when it opens the file, since it appends to a file that exists, and adds the bytes of each line it writes. The size is in bytes, not characters, so a line with `Zürich` in it moves the next offset by one more than its length.
- **No place.** A record that no file holds has none: one written before the config file loads, or after a file can't be written, and the record whose write failed.

## Decisions

| Decision | Reason |
| --- | --- |
| Structured log records, each with a fixed event name | A filter, such as the `logs` command planned in [logs-command.md](../../../roadmap/phase-4/logs-command.md), reads fields instead of matching message text. The console still shows one plain line per record |
| A `decisions` level between `info` and `debug`, and `decisions` as the default | `debug` logs every tool call and every confirmation from the game, which repeat the `action` records. `decisions` shows each agent's actions and reasons without them, and those reasons are what a player watches for |
| One field, `player`, names the agent on every record | One filter then finds everything an agent did, where a second name for the field would hide records from it |
| The agent's name is in the record, not looked up when the feed shows it | An old log shows its names with no game running, and an agent that changes its name keeps the old one on its old records |
| A small logger class of our own, with no logging library | The bridge needs one console format and one file. pino sends output through worker threads, which a single executable has to bundle |
| A new log file starts on `LOAD_READY`, not on a reconnect or on `GAME_READY` | A quit to the main menu keeps the socket open, so a reconnect doesn't mark a new game. `LOAD_READY` comes before the click, so the new game's file holds its loading screen and the reconnect at the click |
| A line's log file is chosen before the line is logged, and the bridge acts on the line after | The line that starts a game's file belongs in that file. A reaction logged before its cause reads backwards, such as a run stopping before the exit line that stopped it |
| One JSON line per record, and one file per game | A JSON line appends without rewriting the file, and `ConvertFrom-Json` in PowerShell or `jq` reads it. One file per game keeps each game's log in one place |
| Synchronous writes to the log file | Records stay in order, and none is lost when the bridge exits right after an error. A write takes microseconds, next to model calls that take seconds. A worker thread would need a flush before exit |
| A log file that can't be written warns, and the bridge keeps logging to the console | The bridge plays without its log file, so a full disk or a locked folder shouldn't stop a game |
| The events the evaluator and the window read have a table of levels and field schemas, which their code writes through | A renamed field or a changed level fails the type check where the event is written, rather than leaving a reader with a field that is never there |
| A note's `failure` is the text the tool gives the model | The window shows what the model was told, from one string, so the two can't disagree |
| A record's place is its file and the byte offset of its line, not its count from the newest record | New records don't move it, so a page read back from it stays put while a run goes on. The logger knows both as it writes, and a reader can seek to the line |
| The place goes to the listeners beside the record, not in it | A record in the file can't hold its own offset, and the record's fields are the ones the log file has |
| The logger replaces the home folder with `~` in every record | Players share logs in bug reports, and a path under the home folder holds the user's name. The logger covers every path, including ones that later code logs |
