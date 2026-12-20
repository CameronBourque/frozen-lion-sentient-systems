# Logs command

Add a `logs` command to the bridge executable that filters a log file by level, event, and player, since several agents write to one log. Part of [phase 4](README.md).

## Tasks

1. **Filter.** Add a function that reads a log file's records and keeps those that match a level, an event name, and a player ID, with tests. Commit: `feat(core): filter log records by level, event, and player`.
2. **Command.** Add `logs <file>` to the bridge executable, with `--level`, `--event`, and `--player`, next to the options that `src/load-config.ts` parses. Print one plain line for each record, as the console does. Commit: `feat(core): filter log files with a logs command`.

## Done when

`bridge logs <file> --player 1 --event turn` prints only player 1's turn records, and an unknown option prints the command's options and exits with an error.

## Record

- [design/core/bridge/logs.md](../../design/core/bridge/logs.md): the command and its options.
