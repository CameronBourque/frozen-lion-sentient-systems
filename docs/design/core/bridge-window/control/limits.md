# Limits

The turn count and spending limits that you set in the window or the console for one session, and what the session has counted toward them. Part of the [control layer](README.md).

## Overrides

The window and the console set the same limits through the `limits` command in the [control layer](README.md): `turnsPerSession` and the four spending limits in `limits` in the [config file](../../bridge/settings.md).

The window shows them in the [sidebar's **Limits** frame](../page/frames.md#limits-frame), with the session's spend.

`sessionLimits` in `src/control/limits.ts` holds the overrides and the session's counts, and reads the config values from the [settings store](../../bridge/settings.md#settings-store) each time, so a saved value applies at once. The agent loop reads the limits through it.

`limitsCalls` in the same file holds `setLimits` and `useConfigValue`, which the `limits` and `use-config-value` [commands](README.md#calls) call, and which send the status.

- **Overrides.** A limit you set is an override held in memory, unless you [save](#save) it. It lasts until the bridge exits, across runs, and the next start of the bridge reads the config file's values again.
- **Reset.** Each limit with an override is marked as set for this session, and a reset removes the override: **Use config value** in the console, or **Reset to default** in the window.
- **Checks.** A value goes through the config file's own checks, so a bad value is refused with the same message the config file gets.
- **Turn limits.** `tokensPerTurn` and `costPerTurn` count one turn, as [stopping.md](../../../agents/turn-loop/stopping.md) says. A new value applies from the next model call.

## Limit rows

`src/control/views/limit-rows.ts` holds what the console's [**Limits** menu](../console/limits-menu.md#limits-menu) and the window both show and read of each limit:

- **Rows.** Each limit's label, such as "Turns per session", the question that asks for it, such as "Turns to play from now", and the format of its value, in the order the front ends list them.
- **Values.** A session limit shows as its count against the limit, such as `5 of 8`, a turn limit as its value, and -1 as "no limit". The status counts only the session limits, so the counts say which limits count over the session.
- **Field values.** A field starts on what is left of a session limit, a turn limit's value, or blank for none, so a value typed back unchanged sets the limit that applies now.
- **Typed values.** Blank reads as no limit, and commas and a leading `$` drop, so a value can be typed as it shows.
- **Rules.** Each row has a rule that says which values the limit takes: a whole number above 0 for the turn count and the tokens, or a dollar amount above 0 for the costs. A refused value shows as its limit's rule, once per rule, in place of the config file's message.
- **Cost limits.** Each row says whether it counts dollars. The cost limits drop out while the status's applied model has no price, or none is applied, so both front ends list only the limits that can stop a run.

The file imports only `src/unset.ts`, `src/control/views/amounts.ts`, and types, so the window's page can bundle it.

## Save

The `limits` command with `save` saves the values to `limits` through the settings store when `save` is true, as the `setup` command saves a model, in place of setting overrides. The save keeps the file's comments.

A saved value is the config value from then on, so it is no longer marked as an override, and a reset keeps it. It keeps counting from when it was set, and the next launch counts it from 0. So a turn count of 3 saved after 5 turns reads 5 of 8, and the next launch reads 0 of 3.

The value is checked before the save, so a refused value saves nothing. A save that fails, such as on a read-only file, still makes the value the config value for the session, as the store keeps every setting it can't write, and logs a `setting_warning`. A reset then keeps it.

The console's **Limits** menu asks whether to save each new value, as [console/limits-menu.md](../console/limits-menu.md#limits-menu) says. The window sends `save` with the values to [`POST /limits`](control-api/README.md).

## Session count

A session runs from the bridge's launch to its exit. `sessionLimits` counts the turns the agents end and the tokens and dollars their model calls spend over the whole session, so a stop and a new **Start** change no count.

The session limits are `turnsPerSession`, `tokensPerSession`, and `costPerSession`. Each counts from when it takes effect: the config file's limits at the launch, and a limit set or reset later from that moment.

The limit that applies is the count when it took effect plus the value set. So a turn count of 3 set after 5 turns reads 5 of 8, and stops the run once the eighth turn ends. A reset counts the config file's value from that moment too.

`limits()` gives the agent loop each session limit as the count it stops at, so the loop compares the session's spend to one number and needs no offsets. A new value applies from the next model call, so you can change it during a run.

The control layer checks `turnsPerSession` as each turn ends, since the agent loop plays one turn at a time and counts none. The limits that the loop checks leave it out.

While a session limit is reached, the start [action](actions.md) refuses, with the limit as its reason, such as `The session played its turn count of 8`. Raise the limit or reset it to start again.

## Status

The window's [header](../page/header.md) and the [console](../console/README.md)'s status line show each session limit as counted against the limit, such as `5 of 8 turns`, and the session's spend against each spending limit.

`status()` holds the value of each limit that applies, the session's count toward each session limit, and the names of the limits with an override. Each change to a limit, each ended turn, and each model call sends a status.

## Decisions

| Decision | Reason |
| --- | --- |
| The front ends leave out the cost limits while the applied model has no price | A cost limit counts what the price gives, so with none it never stops a run, as `spend_warning` says. The price decides it, not the run mode, since a model in API key mode may have no price either |
| Limits set in the window or the console are overrides in memory unless the user saves them | An experiment in one session doesn't change the next, and a value the user settles on is saved with no hand edit. The window marks each override, so a lost one is no surprise |
| A saved value keeps counting from when it was set | The save changes where the value lives, not the user's intent. A save that restarted the count would give the session more turns or spend than the user set |
| A save that fails still applies the value | The user asked for the limit now. A read-only config file shouldn't leave the run without the limit, so the value holds for the session and the warning says why it didn't save |
| The turn count is `turnsPerSession` in the config file, and the `limits` command sets it with the others | One call and one route set every limit, and the turn count gets the config file's checks and messages. A user who always plays a fixed number of turns sets it once |
| The session limits count over the session, not one run | A stop and a new **Start** would otherwise reset the count, so a user who stops to change the setup gets a new budget each time. One count across runs makes a limit mean what the user set |
| Each limit counts from when it takes effect | The user sets a limit while looking at the game, so "3 turns" means 3 more from there. A count from the launch would stop at once in a session that played more. The config file's limits take effect at the launch, so they count the whole session |
| The console and the window read each limit's rows from one file | A label, a unit, or a typed `$` that one front end reads and the other refuses would make the same limit mean two things. A record keyed by limit name fails the type check until a new limit has its row |
| A refused value shows its limit's rule, not the control layer's message | The message is written for the config file, where -1 is no limit and quotes make a value text. In a front end, blank is no limit, and a turn count and a dollar amount take different values |
| The status shows the count against the limit, such as 5 of 8 | A run that stops on a limit looks like a failure unless the user saw it coming. The limit that applies is one number, so the window, the console, and the log name the same value |
| A start at a session limit refuses with the limit as its reason | A run would stop at its first check, and the reason says which limit to raise |
