# Turn styles from the mod's data

Status: confirmed. In a running game on Windows, a row of game data gave a local game simultaneous and dynamic turns, with no DLL. The same row gave a hosted game turns one at a time.

How the agent players mod sets the turn style in both kinds of game, and what the data doesn't fix in a local game. What each style does is in [turn-styles.md](turn-styles.md).

## Questions

1. Does the World Congress work with simultaneous turns in a local game? No test game reached a session.
2. Does it work beside DeDesync and Civ6 Performance (Full) late in a game? Early rounds [ended beside each](../local-game-mode.md#results).
3. Does a round of real agents work in a local game with simultaneous turns? Scripts played every seat.

## What we know now

Players 0, 1, and 2 were human, player 0 was you, and scripts played every seat. Confirmed on Windows with Civ VI 1.0.12.74, DirectX 11, on 2026-12-27, except where a line says otherwise.

### Why the game ignores the setting

From the files of the game:

- **The game reads `TURN_PHASE_TYPE` only in multiplayer.** The function at `0x1654f0` of `GameCore_XP2_FinalRelease.dll` answers `TURNPHASE_SINGLEPLAYER` for every other game mode.
- **A table says what each phase type does.** `TurnPhases` in the gameplay database gives `TURNPHASE_SINGLEPLAYER` the `TurnMode` `TURNMODE_SEQUENTIAL`. The other modes are `TURNMODE_SIMULTANEOUS` and `TURNMODE_DYNAMIC`.

### The setting

- **An `UpdateDatabase` action changes the mode.** It writes `TurnMode` in that table. A criterion on a game setting of our own, `SENTIENT_SYSTEMS_TURN_STYLE`, picks the SQL file.
- **It works in both kinds of game.** `IsAnyMultiplayer()` was false in the local games. In a hosted game that still had `TURNPHASE_SIMULTANEOUS`, `TURNMODE_SEQUENTIAL` gave one active human turn at a time.
- **A save keeps it.** The style held after a load in a local game and in a hosted game, with nothing set again. The game's own setting [is lost at a load](turn-styles.md#one-at-a-time-in-a-hosted-game).
- **A game with no value keeps its own turns.** With the agent players mod on and the setting empty, a hosted game kept the game's own `TurnPhases` rows. Confirmed, 2026-12-28.
- **A save and a load can change the style.** The setting was changed from simultaneous to dynamic during a game. After a save and a load, the turns were dynamic.

### Simultaneous in a local game

- **Every human turn is active together.** It held for 8 rounds of a new game, with the agents ending before you, after you, and on both sides of you.
- **The native AI left the agents' seats alone in a new game.** The core mod made them human when its UI script loaded. On turn 1, each had its settler and warrior with all their moves.
- **A load of the mod's own save keeps the turns.** On turns 9 and 97, all three turns were active, and the agents' units had their moves.
- **The first load of an ordinary save loses one turn.** The turn 96 save had the agents as computer players. Loaded with simultaneous turns, the native AI played turn 96 for both. They were human and active from turn 97.

### Dynamic in a local game

- **It does what a hosted game does.** At peace, all three turns were active. After agent 1 declared war on you, players 0 and 2 were active first, and agent 1 played after both.
- **The game refuses a waiting player's move.** The core mod returned "The game won't start that move."

### What the data doesn't fix

- **An AI's request to an agent still stops the round.** On turn 97, player 8's request to agent 1 left a session open, and player 8's turn hadn't ended when the test stopped over a minute later.
- **With a DLL's hooks, the same round went on.** The game played turns 97 to 102 from the same save, the last two with dynamic turns and a war. Each request to an agent became a notification.
- **With [a hosted game's mode](../local-game-mode.md), it goes on with no DLL.**
- **Your own requests still wait for you.** An AI's offer to you held the round until its screen closed.
- **Deals between human players arrive in the same turn.** You sent agent 1 gold, and agent 1 sent agent 2 gold. Both got the notification while every turn was active. Each accepted on the next turn, and the gold moved.
- **The sender has to close its session.** While it was open, `SentientSystems_RespondToDeal` found no deal. After the close, the receiver needed `ViewPendingDeal` first, as in [human-deals.md](../../dll/human-deals.md#method).

## Method

1. Turn on the agent players mod. Its criteria and `UpdateDatabase` actions are in `packages/agents/mod/SentientSystemsAgents.modinfo`, and its SQL is in `packages/agents/mod/Data/`.
2. In the core mod's UI script, when it loads in a local game, set each marked seat to `SS_TAKEN` and call `Network.BroadcastPlayerInfo(id)`.
3. In `MainMenu`, set `SENTIENT_SYSTEMS_TURN_STYLE` to a [style's value](../../../design/agents/slot-type/game-modes.md#turn-styles) before the host. Start a local game as [local-human-seats.md](../local-human-seats.md#method) says.
4. In game, read `TurnMode` with `GameInfo.TurnPhases()`, and print each player's `IsHuman()` and `IsTurnActive()`.
5. Play rounds with the seats ending in different orders. Declare war from an agent's seat, and play three more.
6. Load the turn 96 save in [switch-stalls.md](../../lua/computer-slots/switch-stalls.md#method), set the style and the marks, save, and load it. Play rounds without the DLL, then with [the hooks](../../dll/ai-requests/hook.md#a-hook-that-lets-the-round-go-on).
7. Close your own sessions and the leader screen. The screen locks the game while it is open, so a script that closes only the session leaves the round stopped.

## Results

| Game | Style | DLL | Turns played |
| --- | --- | --- | --- |
| New local game, 4 civs | Simultaneous | No | 1 to 8 |
| The same, loaded | Dynamic, with a war from turn 10 | No | 9 to 12 |
| Turn 96 save, local, 12 civs | Simultaneous | No | 96, then stopped on 97 |
| The same, loaded at turn 97 | Simultaneous | Yes | 97 to 100 |
| The same, loaded at turn 101 | Dynamic, with a war | Yes | 101 and 102 |
| New hosted game, 4 civs | One at a time | Yes | 1 to 5 |

On 2026-12-28, the agent players mod set the style in four new hosted games with 4 civs, three of them human. Each was read on turn 1, then saved, loaded, and read again with the same result:

| `SENTIENT_SYSTEMS_TURN_STYLE` | Active human turns |
| --- | --- |
| `TURNMODE_SIMULTANEOUS` | All three |
| `TURNMODE_DYNAMIC` | All three, at peace |
| `TURNMODE_SEQUENTIAL` | Player 0 only |
| Not set | All three |

Date checked: running game on Windows on 2026-12-27 and 2026-12-28, and the game files on 2026-12-27.
