# Logs

How the bridge logs: one record for each line, log levels, the home folder hidden, and one JSON log file for each game. Part of the [bridge](README.md).

`src/main.ts` creates one `Logger`, from `src/log.ts`, and passes it to the code that logs. Each call builds a log record with `time`, `level`, `event`, `msg`, and any fields, such as `{ "level": "info", "event": "turn", "msg": "Player 0's turn started", "playerId": 0 }`.

`time` is UTC in ISO 8601 form. `event` is a fixed name for each kind of line, such as `connected`, `core_version`, `turn`, `bad_line`, or `core_error`, so a filter matches the name and not the message.

The console prints the local time and `msg`, with `warning: ` or `error: ` in front, and sends warnings and errors to stderr. It prints through the console output, which holds the lines while a menu asks, as [console.md](../bridge-window/console.md#held-output) says.

- **Levels.** From quietest to noisiest, the levels are `error`, `warn`, `info`, `decisions`, and `debug`. `logLevel` in the config file names the noisiest level the logger writes, to the console and to the file alike.

  `src/log-levels.ts` holds the levels and their order, and imports nothing, so the bridge window's page bundles it.

  `decisions` holds each agent action and its reason, as an `action` record from the [MCP server](../mcp-server/tools.md), and each read, as a `read` record. Until the config file loads, the logger writes at `decisions`.

  `debug` adds each tool call with its input and outcome, as a `tool_call` record, and the game's confirmation of each action, as an `action_done` record.
- **Event table.** The events that the [evaluator](../../evaluation/reliability.md) reads back are `turn_ended`, `state_size`, `action`, `model_call`, `turn_forced`, `turn_stopped`, and `metrics_failed`.

  `state_size` comes before the model's first call on each turn the agent plays, answer turns and turns started again included.

  It holds the state's bytes as the model reads it, with the [tiles as rows](../../agents/prompt.md#tile-rows), the turn message's bytes, and each section's bytes, largest first, as [state size](../../testing.md#state-size) measures them. `again` or `answer` marks a turn of those kinds, so a report can keep one record for each turn.

  Each has an entry in `LOG_EVENTS` in `src/log-events.ts`, with its level and a zod schema of its fields, and its code writes it with `logEvent`. The types check each record's fields where it is written, and the evaluator parses the record with the same schema.
- **Record listeners.** `onRecord(listener)` calls a listener with each record that the logger writes, and its [cursor](#record-cursors), after it hides the home folder, so the bridge window's [feed](../bridge-window/page/feed.md) can pass the log to the window. It returns a call that removes the listener.
- **Home folder.** Before it writes a record, the logger replaces the user's home folder with `~` in `msg` and in every string field, such as `~\OneDrive\Documents\sentient-systems.yaml`. The match ignores case, and it only matches a whole folder name.
- **Log files.** The logger writes each record as one JSON line to `logs/<date>-<time>.log` in the config file's folder, such as `logs/2026-10-23-181911.log`, named by local time. The first file opens when the config file loads, so it holds the startup lines.

  Each load starts a new file on the `LOAD_READY` line of the [load signal](../mod/lines.md#load-signal), so a game's file begins at its loading screen. A reconnect doesn't start a file. The core mod prints `CORE_LOADED` early in a load, before `LOAD_READY`, so that record ends the old game's file.

  An exit to the main menu starts a new file on the [exit line](../mod/lines.md#exit-line), `GAME_EXIT`, so the game's file ends there, and the main menu's lines go to a file of their own until the next load.

  `readLine` in `src/events.ts` calls `chooseLogFile` before it logs a line, so the line that starts a new file is the first record in it. It calls `onEvent` after, so what the bridge does about a line, such as stopping a run on `GAME_EXIT`, is logged after the line.

  The [metrics lines](../../evaluation/metrics-line.md) go to a file next to each log file, with the same name and the ending `.metrics.jsonl`, such as `logs/2026-10-23-181911.metrics.jsonl`. The [replay data](../../evaluation/replay-data.md) goes beside them, ending in `.replay.json`.

  A config file that fails to load has no folder for logs, so its error goes to the console only. Each write is synchronous. If the folder or the file can't be written, the logger warns once and logs to the console only.

## Record cursors

A record's cursor names where its line starts: `{ "file": "2026-10-23-181911.log", "offset": 4096 }`, the log file's name and the byte offset of the line in it. The bridge window's feed pages back through a game's records from a cursor.

- **Offsets.** The logger takes the file's size when it opens the file, since it appends to a file that exists, and adds the bytes of each line it writes. The size is in bytes, not characters, so a line with `Zürich` in it moves the next offset by one more than its length.
- **No cursor.** A record that no file holds has none: one written before the config file loads, or after a file can't be written, and the record whose write failed.
- **Name, not path.** The cursor names the file in the logs folder, not its path, so a reader can only ask for a file the bridge has listed, and the cursor doesn't show the folder.

## Decisions

| Decision | Reason |
| --- | --- |
| Structured log records, each with a fixed event name | A filter, such as the `logs` command planned for [phase 4](../../../roadmap/phase-4/README.md#scope), reads fields instead of matching message text. The console still shows one plain line per record |
| A `decisions` level between `info` and `debug`, and `decisions` as the default | `debug` logs every tool call and every confirmation from the game, which repeat the `action` records. `decisions` shows each agent's actions and reasons without them, and those reasons are what a player watches for |
| A small logger class of our own, with no logging library | The bridge needs one console format and one file. pino sends output through worker threads, which a single executable has to bundle |
| A new log file starts on `LOAD_READY`, not on a reconnect or on `GAME_READY` | A quit to the main menu keeps the socket open, so a reconnect doesn't mark a new game. `LOAD_READY` comes before the click, so the new game's file holds its loading screen and the reconnect at the click |
| A line's log file is chosen before the line is logged, and the bridge acts on the line after | The line that starts a game's file belongs in that file. A reaction logged before its cause reads backwards, such as a run stopping before the exit line that stopped it |
| One JSON line per record, and one file per game | A JSON line appends without rewriting the file, and `ConvertFrom-Json` in PowerShell or `jq` reads it. One file per game keeps each game's log in one place |
| Synchronous writes to the log file | Records stay in order, and none is lost when the bridge exits right after an error. A write takes microseconds, next to model calls that take seconds. A worker thread would need a flush before exit |
| A log file that can't be written warns, and the bridge keeps logging to the console | The bridge plays without its log file, so a full disk or a locked folder shouldn't stop a game |
| The events the evaluator reads have a table of levels and field schemas, which their code writes through | A renamed field or a changed level fails the type check where the event is written, rather than leaving the evaluator with a field that is never there |
| A record's cursor is its file and the byte offset of its line, not its place from the newest record | New records don't move it, so a page read back from it keeps its place while a run goes on. The logger knows both as it writes, and a reader can seek to the line |
| The cursor goes beside the record, not in it | A record in the file can't hold its own offset, and the record's fields are the ones the log file has |
| The logger replaces the home folder with `~` in every record | Players share logs in bug reports, and a path under the home folder holds the user's name. The logger covers every path, including ones that later code logs |
