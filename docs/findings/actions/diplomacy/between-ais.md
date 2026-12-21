# Diplomacy between two AIs

Status: open. Over six AI turns of a running game with Gathering Storm, no statement went between two AIs.

Whether two AIs open diplomacy sessions with each other, and what a Lua state can see of them. This is question 5 of the [computer slot test](../../../design/agents/slot-type.md#computer-slot-test). How a session is read and answered is in [sessions.md](sessions.md).

## Questions

1. Do two AIs open sessions with each other, out of sight of the UI state?

## What we know now

Over six AI turns, from turn 85 to turn 91, the `Events.DiplomacyStatement` listener in `SentientSystemsCore_UI` saw 15 statements. Every one went from an AI to the player, and none went between two AIs.

The UI state may get this event only for sessions with the local player. Confirmed on Windows on 2026-11-13.

## Method

1. Add the listeners in step 1 of the [AI sessions method](sessions.md#method).
2. End turns, and read the sender and the receiver of each statement in the log.

## Results

A single-player game with Gathering Storm, in `SentientSystemsCore_UI`:

| Call | Result | Date |
| --- | --- | --- |
| End turns 85 to 90, with the closing listener | 15 statements, each from an AI to the player. No statement between two AIs | 2026-11-13 |

Date checked: running game on Windows on 2026-11-13.
