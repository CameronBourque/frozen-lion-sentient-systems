# Console keys

Give the console a status line and the `s`, `x`, and `q` keys, so a terminal user starts, stops, and resumes runs without restarting the bridge. Part of [phase 3](README.md).

## Tasks

1. **Status lines.** Add `showStatus` in `src/control/console.ts`, which prints the status line and the spend line that [console.md](../../design/core/bridge-window/console.md#status-line-and-keys) shows, in a terminal.

   Test the countdown, no limit, and a spend over its limit. Commit: `feat(core): draw the console status line`.
2. **Keys.** After the picker, read keys in raw mode through `Terminal` in `src/model/menu.ts`. Write the keys as a table of key, label, and action in `src/control/console.ts`, and print the key line from it below the status lines.

   `s` calls `start()`, `x` calls `stop()`, and `q` stops the run and exits.

   Raw mode turns Ctrl+C into a key, so the key reader keeps its two-press meaning. The picker reads keys too, so the key reader pauses while `start()` asks.

   Commit: `feat(core): start and stop runs with keys in the console`.
3. **Headless runs.** Without a terminal, or with `--turns`, start a run at once and exit when it stops, as today. Remove the exit after each stop from `src/main.ts` for a terminal run. Commit: `feat(core): keep the bridge open after a run stops in a terminal`.

## Done when

In a running game, in a terminal, `s` plays a turn, `x` stops it, and `s` resumes the same turn without a restart. `--turns 1` and a piped input still exit after the run.

## Record

- [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md): name `src/control/console.ts`.
- [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md): a stop in a terminal keeps the bridge open, and resuming no longer needs a restart.
