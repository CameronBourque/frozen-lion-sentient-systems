# Player slots

Status: open. Which slots are human before and after a single-player host, an all-computer host, and a short autoplay are confirmed in a running game on Windows.

How a single-player game hosted from the `MainMenu` state picks its human player, and whether every civ can be a computer. The setup calls are in [front-end/game-setup.md](front-end/game-setup.md). The design that needs this is the [computer slot test](../../design/agents/slot-type.md#computer-slot-test).

## Questions

1. Does an autoplay with no turn limit, `AutoplayManager.SetTurns(0)`, keep every civ with the AI for the whole game? The game's `Automation_StandardTests.lua` says a turn count of 0 means no limit.
2. During an autoplay, does `Players[0]:IsHuman()` read false, and does the core mod print `AGENT_TURN` for player 0?

## What we know now

- **Before the host.** After `SetToDefaults()`, and after the Play Now setup, `GameConfiguration.GetHumanPlayerCount()` is 0, every slot is `SS_COMPUTER`, and `Network.GetLocalPlayerID()` is -1. Confirmed, 2026-11-30.
- **The host makes player 0 human.** After `Network.HostGame(ServerType.SERVER_TYPE_NONE)`, player 0 is `SS_TAKEN`, `Players[0]:IsHuman()` is true, and `Game.GetLocalPlayer()` is 0. The other players stay `SS_COMPUTER`. Confirmed, two hosts, 2026-11-30.
- **Every slot set to computer.** Setting each participating slot to `SS_COMPUTER` with `SetSlotStatus` right before the host still gave a human player 0. So a single-player host can't start with no human. Confirmed, one host, 2026-11-30.
- **How the game's tests watch an AI-only game.** `Automation_StandardTests.lua` turns human slots into computer slots, hosts, and runs `AutoplayManager` with `SetTurns`, `SetReturnAsPlayer(0)`, `SetObserveAsPlayer`, and `SetActive(true)`.

  When `Game.GetLocalPlayer()` is `NONE`, it watches as an observer. From game files, 2026-11-30.
- **Autoplay.** In `InGame` on turn 1, `AutoplayManager` with `SetTurns(3)` and `SetObserveAsPlayer(PlayerTypes.OBSERVER)` played 3 turns in under 5 s on Online speed. Then it turned itself off, and player 0 was the human local player again on turn 4. Confirmed, 2026-11-30.
- **Exit from the tuner.** `Events.ExitToMainMenu()` in `InGame` reached the `MainMenu` state within 1 s, from an unsaved game. Confirmed, two exits, 2026-11-30.

## Method

1. With the game at the main menu, run the Play Now setup through the tuner, as [front-end/game-setup.md](front-end/game-setup.md) describes. Print `GameConfiguration.GetHumanPlayerIDs()`, `GetAIPlayerIDs()`, and each slot's `GetSlotStatus()` and `IsHuman()`.
2. Host with auto-start on. In `InGame`, print `Game.GetLocalPlayer()`, and each major player's `IsHuman()` and slot status.
3. Exit with `Events.ExitToMainMenu()`. Set up again, set each participating slot to `SS_COMPUTER`, host, and print the same values.
4. In that game, start `AutoplayManager` for 3 turns with the observer as the watcher. Print the turn, `AutoplayManager.IsActive()`, and the local player every 5 s.

## Results

| Check | Local player | Player 0 | Player 1 |
| --- | --- | --- | --- |
| After the setup, before the host | -1 | `SS_COMPUTER`, not human | `SS_COMPUTER`, not human |
| After the host | 0 | `SS_TAKEN`, human | `SS_COMPUTER` |
| Every slot set to computer, after the host | 0 | `SS_TAKEN`, human | `SS_COMPUTER` |
| After a 3-turn autoplay, on turn 4 | 0 | Human | Not human |

The slot status values are `SS_OPEN` 0, `SS_COMPUTER` 1, `SS_CLOSED` 2, `SS_TAKEN` 3, and `SS_OBSERVER` 4.

Date checked: running game on Windows, smoke test preset, on 2026-11-30, and the game files on 2026-11-30.
