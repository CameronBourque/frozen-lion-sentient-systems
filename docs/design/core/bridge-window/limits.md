# Limits

The turn count and spending limits that you set in the window or the console for one session, and the countdown to the turn count. Part of the [bridge window](README.md).

## Overrides

The window and the console set the same limits through `setLimits` and `setTurns` in the [control layer](control.md): the turn count, and the four spending limits in `limits` in the [config file](../settings.md). The window shows them beside **Start**, with the run's spend.

`sessionLimits` in `src/control/limits.ts` holds the turn count and the spending limit overrides, and the agent loop reads the limits through it.

- **Overrides.** A limit you set is an override held in memory. It never writes the config file. It lasts until the bridge exits, across runs, and the next start of the bridge reads the config file's values again.
- **Reset.** Each limit with an override is marked as set for this session, and **Use config value** removes the override. The config file has no turn count, so a turn count set by `--turns` or for the session is an override, and **Use config value** removes it.
- **Checks.** A value goes through the config file's own checks, so a bad value is refused with the same message the config file gets.
- **Spending limits.** The run limits count one [run](runs.md). A new limit applies from the next model call, so you can change it during a run.
- **Turn count.** It counts from where you are. Set to n, it stops the run after the agents end n more turns, counted from the turn in progress when you set it, or from **Start** when no run plays. Set to -1, it stops no run.

  Each **Start** counts again from the turn in progress. `--turns` sets it at start, and it counts from the first run.

## Countdown

The [status view](status-view.md) and the [console](console.md)'s status line show the turns left, such as `3 of 10 turns left`, and the run's spend against each spending limit.

`status()` holds the turn count, the turns left, the spending limits that apply, and the names of the limits with an override. The turns left count down during a run. Between runs they show the whole count, since **Start** counts again. Each change to a limit sends a status.

## Decisions

| Decision | Reason |
| --- | --- |
| Limits set in the window or the console are overrides in memory, not saved to the config file | The config file stays the user's defaults, and an experiment in one session doesn't change the next. The window marks each override, so a lost override is no surprise |
| The turn count counts from the turn in progress | The user sets it while looking at the game, so "10 turns" means 10 more from there. A count from the first turn would stop at once on a resumed game |
| The window and the console show the turns left | A run that stops on its turn count looks like a failure unless the user saw it coming |
