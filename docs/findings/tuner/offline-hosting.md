# Offline hosting

Status: confirmed. A local game starts and plays with Steam in offline mode, and a hosted game doesn't start. A hosted game that is already running goes on when the network drops, and its Steam server reconnects by itself.

What still works for a game with agents in human seats when Steam or the network is offline. How a hosted game starts is in [multiplayer.md](multiplayer.md#hosted-from-the-tuner-with-two-humans), and how a local game gets its human seats is in [local-human-seats.md](local-human-seats.md).

## Questions

None open.

## What we know now

Confirmed on Windows, 2026-12-23:

- **A local game works with Steam in offline mode.** Civ VI started from Steam, and the core mod loaded. `Network.HostGame(ServerType.SERVER_TYPE_NONE)` reached turn 1, player 1's seat became human, and three rounds ended with the tuner open.
- **A hosted game is refused with Steam in offline mode.** The computer was still on the internet. `Network.HostGame(ServerType.SERVER_TYPE_STEAM)` left `Network.IsInSession()` false, and the log shows no game server.
- **The host call returns a different value when it is refused.** It returned 4 for the refused host, and 1 for each host that worked.
- **A hosted game goes on when the network drops.** Turns 3 to 20 ended in a row with the network off, each with a switch to player 1 for its end turn. The tuner stayed connected, `Network.IsInSession()` stayed true, and player 1's seat stayed human.
- **The game shows no message.** None appeared when the network dropped or when it came back.
- **The Steam server reconnects by itself.** It was connected again within 6 s of the probe first seeing the network up, in two games. The rounds after that ended as before.

These runs don't show whether an agent's orders act while the network is off. The probe's test move didn't move the agent's warrior, with the network on or off.

## Method

1. Host a private game with slots 0 and 1 set to `SS_TAKEN`, as [multiplayer.md](multiplayer.md#method) says. Found a city for each seat.
2. Add the switch and the chain from [human-seats.md](human-seats.md#method), for one agent.
3. Disconnect the network for a minute. From a script on the same computer, end a round about every 6 s, and print the turn, `IsHuman()`, `IsTurnActive()`, and `Network.IsInSession()` each round.
4. Reconnect, and play eight more rounds. Read the Steam lines in `net_connection_debug.log`.
5. Quit Civ VI, put Steam in offline mode, and start Civ VI. Start a local game as [local-human-seats.md](local-human-seats.md#method) says, and end three rounds.
6. Exit to the main menu, and host with `SERVER_TYPE_STEAM`. Print what `Network.HostGame` returns, and `Network.IsInSession()`.

## Results

| Game | Connection | Result |
| --- | --- | --- |
| Hosted | Network off during turns 3 to 20 | Every round ended, and eight more after it came back |
| Local | Steam in offline mode | Turn 1, then three rounds |
| Hosted | Steam in offline mode | Refused |

An earlier hosted game also went on with the network off, from turn 29 to turn 68. Its agent was defeated on turn 31, so most of those rounds had no agent. What the defeat did is in [human-seats.md](human-seats.md#what-we-know-now).

Date checked: running game on Windows on 2026-12-23.
