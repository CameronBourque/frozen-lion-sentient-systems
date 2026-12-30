# Core mod lines

The lines the core mod prints for the bridge: turn and session signals, game option warnings, load lines, action lines, the version report, and errors. Part of the [core mod](README.md).

## Tagged lines

Every line the bridge must read has the form `[SENTIENTSYSTEMS] <KIND> <args>`, joined with spaces. `SentientSystems_Print` in `Scripts/SentientSystemsCore_Common.lua` prints them.

The tuner adds the state's name in front, so the bridge receives lines such as `SentientSystemsCore_UI: [SENTIENTSYSTEMS] AGENT_TURN 0`. See [findings/tuner/protocol.md](../../../findings/tuner/protocol.md#what-we-know-now).

## Turn events

The UI script listens for `Events.PlayerTurnActivated` and prints `AGENT_TURN <playerID> <turn>` when an agent player's turn starts, with the game turn. The tuner connection carries that line to the bridge, which logs the turn number as the turn starts.

The bridge also reads a line with no turn, from an older core mod, and logs the start without a number. It reads an `again` with no count as a count of 1.

When the event's `isFirstTime` is false, the line is `AGENT_TURN <playerID> <turn> again <count>`.

The game fires the event again when it cancels the end of a turn, such as when a queued move stops short, and when a [World Congress session](../../agents/turn-loop/turn-ends.md#a-world-congress-session) opens. See [findings/actions/end-turn.md](../../../findings/actions/end-turn.md#with-a-queued-move-that-stops-short).

The count is how often that player's turn has started again in this game turn. A game load clears it.

An agent beside you can be [done](../../architecture.md#agents-that-are-done) with a turn that is still active. The script prints no line for it, so the bridge doesn't play the turn a second time. It still cancels the agent's moves that can't go on, because such a move would cancel the next end of the turn too.

Before the turn line, the script prints `OPTION_OFF <option>` for each [fast turn option](../../agents/turn-loop/README.md#game-options) that's off.

It reads each option with `UserConfiguration.GetValue(<option>)`, which returned the number `0` for an option that was off, on Windows on 2026-11-27. The check counts `false` and `0` as off, and a `nil` value prints nothing. The bridge logs the line as an `option_off` warning.

One function in `SentientSystemsCore_UI.lua` decides which players are agent players. It reads the [player list](../../architecture.md#player-list) at each check.

With no list, it picks the local player while the [seat claim](../../architecture.md#seat-claim) is set. `SentientSystems_SetSeatClaim(isClaimed)` in the same file sets and clears it. With no claim either, it picks no player.

## Session signal

The UI script prints `AGENT_SESSION <playerID>` when a leader screen with a choice or a deal waits for the agent in the seat, and its turn is over or it is [done](../../architecture.md#agents-that-are-done).

The round waits for the answer, so the bridge [has the agent give it](../../agents/turn-loop/answer-turns.md).

It prints the line from `Events.DiplomacyStatement`, and from `Events.LocalPlayerChanged` for one already open, such as a screen you left up. The [sessions file](state.md) first keeps the statement, and closes it if it is a goodbye, which then prints nothing. For a person, it only keeps the statement.

It prints none while the agent plays its turn, which answers the screen itself, or for an agent beside you, whose session is [your own leader screen](actions/README.md#answer-a-leader-screen-first).

## Resync

`SentientSystems_Resync()` in the UI script prints the turn line for each living agent player whose turn is active and who isn't [done](../../architecture.md#agents-that-are-done), after the same `OPTION_OFF` lines, as the turn event does.

It prints [session signals](#session-signal) by the event's rule.

After a load, the turn event can fire during the socket reset or not at all, so the resync's may be the only one. See [end-turn.md](../../../findings/actions/end-turn.md#with-a-queued-move-that-stops-short).

The bridge calls it on each connect, so a restart mid-turn doesn't miss the turn. A turn that started again gets the `again <count>` that its event printed.

## Load line

Each time the UI script loads, including after a live reload, it prints `CORE_LOADED <state>`, with the state name from `ContextPtr:GetID()`. The bridge logs it, which marks where the core mod started.

## Load signal

The UI script prints these lines during a load:

- **`LOAD_READY`.** `Events.LoadGameViewStateDone` prints it when the loading screen shows its button. The tuner carries the line, but runs no commands until the click.
- **`GAME_READY <turn>`.** `Events.LoadScreenClose` prints it, with the turn from `Game.GetCurrentGameTurn()`, when the button is clicked, by the player or by the game. Commands work from then on.

  In two loads the turn was one less than the state's, as [agent-loop.md](../../../findings/agent-runs/agent-loop.md#end-turn-run) says, so the bridge reads the turn from the state.

The socket resets right after the click, and the `GAME_READY` line reaches the bridge first. In hotseat and other games where the game clicks the button, the two lines come one right after the other. See [findings/lua/state-list.md](../../../findings/lua/state-list.md#state-list-over-a-session).

`Events.LoadScreenClose` also calls `Automation.SetAutoStartEnabled(false)`. A test preset turns on [auto-start](../../../findings/lua/front-end/auto-start.md) so the loading screen clicks its own button, and the flag stays on through the load. With it off, the player's next load waits for their click.

## Exit line

`Events.ExitToMainMenu` prints `GAME_EXIT <turn>`, with the turn from `Game.GetCurrentGameTurn()`, when the player exits to the main menu from the pause menu or the end-of-game screen. The socket stays open through the exit, and the line reaches the bridge before the in-game states close.

No mod Lua runs in the front end, so this line is the bridge's only sign of the exit. See [findings/lua/front-end/mod-lua.md](../../../findings/lua/front-end/mod-lua.md). An exit to the desktop closes the socket, and the bridge logs `disconnected`.

## Game over lines

`Events.TeamVictory` prints `GAME_OVER <turn> <victory> <playerID>...` when a team wins, such as `GAME_OVER 91 VICTORY_CULTURE 0`. It names the victory's type and each living player on the winning team.

`Events.PlayerDefeat` prints `AGENT_DEFEATED <playerID> <turn> <defeat>` when an agent player is out of the game, such as `AGENT_DEFEATED 0 40 DEFEAT_DEFAULT`. It prints nothing for an AI player.

Both read the type as the end-of-game screen does, as [game-end.md](../../../findings/state/victories/game-end.md) says. The bridge stops on them, as [stopping.md](../../agents/turn-loop/stopping.md) says.

## Action lines

When a game event ends an open [watch](actions/changes.md#watches), the UI script prints `ACTION_DONE <token>`, with the token the action's result gave. The bridge waits for the line, then reads the changed records. The game's own events, with no watch open, print nothing.

## Errors

### Event handlers

`SentientSystems_CatchErrors(name, handler)` in `Scripts/SentientSystemsCore_Common.lua` returns the handler wrapped in `pcall`. Each event handler is added through it, such as `Events.PlayerTurnActivated.Add(SentientSystems_CatchErrors("OnPlayerTurnActivated", OnPlayerTurnActivated))`.

When the handler raises a Lua error, the helper prints `ERROR <handler> <message>` in its place. The functions the bridge calls, such as `SentientSystems_Resync()`, aren't wrapped, because the tuner already returns their errors to the call.

The game's Lua puts the stack trace in the error message, so the line carries the trace without the `debug` library, which UI states don't have. See [findings/lua/dialect.md](../../../findings/lua/dialect.md#what-we-know-now).

The helper escapes each backslash as `\\`, each newline as `\n`, and each percent sign as `\p`. The whole error then arrives as one line, and the game's log doesn't read a `%` as a printf format code.

### Missing files

`SentientSystems_Include(name)` in the same file loads a file as `include` does. The scripts load every core mod file through it, except `SentientSystemsCore_Common`, which defines it.

When the game knows no file by that name, `include` returns an empty list and raises no error. The helper prints `ERROR include found no file named <name>` instead.

That happens when a file is added to the `.modinfo` and the game isn't restarted. See [findings/lua/contexts.md](../../../findings/lua/contexts.md#the-core-mods-states).

## Version report

`SentientSystems_GetVersion()` in the UI script reads `<Properties><Version>` from the mod's `.modinfo` and prints `CORE_VERSION <version>`. See [versioning.md](../../versioning.md#release-flow).

## Decisions

| Decision | Reason |
| --- | --- |
| The turn signal names the game turn | The bridge logs a turn's start before it reads the state. With the turn in the line, a turn that starts while the last one ends reads as the next turn, not the same one |
| Lines for the bridge start with `[SENTIENTSYSTEMS]` | The tuner carries every print from every state, including the game's and other mods'. The tag lets the bridge pick out its own lines, and another mod's `AGENT_TURN` print can't start an agent turn |
| A file that `include` can't find prints an `ERROR` line | `include` returns an empty list with no error. The first sign would come later, as a call to a `nil` function, with nothing to say which file is missing |
| Event handlers report Lua errors as tagged `ERROR` lines | An uncaught error reaches the bridge only as an untagged game line, which it ignores. The bridge would wait for a turn signal that never comes, and nothing would say why |
| The error helper uses `pcall`, not `xpcall` with `debug.traceback` | The error message already holds the stack trace, and UI states have no `debug` library. `pcall` also passes the handler's arguments, so the helper needs no closure |
| The error helper escapes newlines and backslashes | The tuner sends each line of a print as its own line, and only the first one has the state's name. Without the escapes, the trace would arrive as untagged lines |
| A leader screen with a choice outside the agent's turn prints its own line, not a turn signal | The AI turns wait for the answer, and no turn signal comes until then. The bridge skips a turn signal on a turn the agent already ended, and a session needs only the answer tools |
| The turn signal comes from the UI state | The gameplay and UI events both fire once per human turn. The bridge already calls the UI state for the version report and for actions |
| The core mod checks the game options and prints a line, and the bridge only logs it | The options live in the game's `UserConfiguration`, which a UI state reads at no cost. The bridge would need a command on each turn to read them |
| The load signal is tagged lines from the loading screen's events | The bridge reads only tagged lines. `LOAD_READY` comes before the click, so the new log file starts there. `GAME_READY` arrives before the socket resets, so it needs no resync |
| The core mod turns off auto-start on every `LoadScreenClose`, not only after a test preset | The flag stays on through a load, and the mod can't tell a preset's load from the player's. Turning it off after each load costs one call, and the player never has a load skip its button |
| The game over line names the winning team's players, not the team | The bridge knows players, not teams, and a final metrics line says whether its player won |
| The exit line comes from `Events.ExitToMainMenu` in game, not from the front end or a poll of the state list | A mod's front-end UI context doesn't load. A poll would send a tuner request every few seconds and can't run during a load, and the in-game event fires on each exit button |
