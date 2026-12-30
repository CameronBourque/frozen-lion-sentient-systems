# Turn and session lines

The lines that say an agent has a turn to play or a leader screen to answer, and the resync that repeats them. Part of the [core mod lines](README.md).

## Turn events

A defeated agent gets no turn or session line, so the bridge starts nothing for it.

The UI script listens for `Events.PlayerTurnActivated` and prints `AGENT_TURN <playerID> <turn>` when an agent player's turn starts, with the game turn. The tuner connection carries that line to the bridge, which logs the turn number as the turn starts.

The bridge also reads a line with no turn, from an older core mod, and logs the start without a number. It reads an `again` with no count as a count of 1.

When the event's `isFirstTime` is false, the line is `AGENT_TURN <playerID> <turn> again <count>`.

The game fires the event again when it cancels the end of a turn, such as when a queued move stops short, and when a [World Congress session](../../../agents/turn-loop/turn-ends.md#a-world-congress-session) opens. See [findings/actions/end-turn.md](../../../../findings/actions/end-turn.md#with-a-queued-move-that-stops-short).

The count is how often that player's turn has started again in this game turn. A game load clears it.

An agent beside you can be [done](../../../architecture/held-requests.md#agents-that-are-done) with a turn that is still active. The script prints no line for it, so the bridge doesn't play the turn a second time. It still cancels the agent's moves that can't go on, because such a move would cancel the next end of the turn too.

Before the turn line, the script prints `OPTION_OFF <option>` for each [fast turn option](../../../agents/turn-loop/README.md#game-options) that's off.

It reads each option with `UserConfiguration.GetValue(<option>)`, which returned the number `0` for an option that was off, on Windows on 2026-11-27. The check counts `false` and `0` as off, and a `nil` value prints nothing. The bridge logs the line as an `option_off` warning.

One function in `SentientSystemsCore_UI.lua` decides which players are agent players. It reads the [player list](../../../architecture/agent-players.md#player-list) at each check.

With no list, it picks the local player while the [seat claim](../../../architecture/agent-players.md#seat-claim) is set. `SentientSystems_SetSeatClaim(isClaimed)` in the same file sets and clears it. With no claim either, it picks no player.

## Session signal

The UI script prints `AGENT_SESSION <playerID>` when a leader screen with a choice or a deal waits for the agent in the seat, and its turn is over or it is done.

The round waits for the answer, so the bridge [has the agent give it](../../../agents/turn-loop/answer-turns.md).

It prints the line from `Events.DiplomacyStatement`, and from `Events.LocalPlayerChanged` for one already open, such as a screen you left up. The [sessions file](../state.md) first keeps the statement, and closes it if it is a goodbye, which then prints nothing. For a person, it only keeps the statement.

It prints none while the agent plays its turn, which answers the screen itself, or for an agent beside you, whose session is [your own leader screen](../actions/README.md#answer-a-leader-screen-first).

## Resync

`SentientSystems_Resync()` in the UI script prints the turn line for each living agent player whose turn is active and who isn't done, after the same `OPTION_OFF` lines, as the turn event does.

It prints [session signals](#session-signal) by the event's rule, and `NO_AGENTS_LEFT` by the rule of the [game over lines](load-and-end.md#game-over-lines).

After a load, the turn event can fire during the socket reset or not at all, so the resync's may be the only one. See [end-turn.md](../../../../findings/actions/end-turn.md#with-a-queued-move-that-stops-short).

The bridge calls it on each connect, so a restart mid-turn doesn't miss the turn. A turn that started again gets the `again <count>` that its event printed.

## Decisions

| Decision | Reason |
| --- | --- |
| The turn signal names the game turn | The bridge logs a turn's start before it reads the state. With the turn in the line, a turn that starts while the last one ends reads as the next turn, not the same one |
| A leader screen with a choice outside the agent's turn prints its own line, not a turn signal | The AI turns wait for the answer, and no turn signal comes until then. The bridge skips a turn signal on a turn the agent already ended, and a session needs only the answer tools |
| The turn signal comes from the UI state | The gameplay and UI events both fire once per human turn. The bridge already calls the UI state for the version report and for actions |
| The core mod checks the game options and prints a line, and the bridge only logs it | The options live in the game's `UserConfiguration`, which a UI state reads at no cost. The bridge would need a command on each turn to read them |
