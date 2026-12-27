# Joining screen

Status: confirmed. Hiding the game's "joining" screen during a launch can reset the hosted game to single player. Each of the three starts with that reset failed. Both starts that left the screen alone reached turn 1.

What happens when a script closes the "joining" screen while a hosted game launches, and whether the `Test` state can host a game. See the [front-end findings](README.md). The screen's events are in [own-lobby.md](own-lobby.md#what-we-know-now).

## Questions

1. Does an open lobby keep the main menu from showing when the "joining" screen closes? The lobby was open in the [earlier test](own-lobby.md#results) that hid the screen with no failure, and closed in these.
2. How does the reset lead to a crash? The two crashes were in different parts of the game.

## What we know now

Confirmed on Windows, 2026-12-27, unless a line says otherwise:

- **The main menu resets the game's setup when it shows.** `OnShow` in `<game>\Base\Assets\UI\FrontEnd\MainMenu.lua` calls `GameConfiguration.SetToDefaults()`, which sets up a single-player game. From game files.
- **Hiding the "joining" screen can cause that reset.** In three of four starts that hid it, `Modding.log` had `Game Mode: Single-Player` within 0.4 s of the first `Game Mode: Multi-Player`. The fourth start had no reset, and reached turn 1.
- **Each start with the reset failed.** Two crashed with an access violation. The third loaded, logged `Game Mode: SINGLEPLAYER`, and didn't answer the tuner after the load.
- **With the screen left alone, there was no reset.** Two starts in a row, with an exit to the main menu between them, logged `Game Mode: INTERNET` and reached turn 1.
- **The `Test` state can host an online game.** After `include("PlayerSetupLogic")`, the calls in [own-lobby.md](own-lobby.md#method) with `SERVER_TYPE_STEAM` started a game with the tuner open. The include also worked after an exit from a game.
- **The mod's menu entry doesn't cause the failures.** Both starts that left the screen alone had the entry in place.
- **An online game's defaults match the lobby.** After the setup with `GameModeTypes.INTERNET`, the map size was `MAPSIZE_SMALL`, six players took part, and the turn timer was `TURNTIMER_NONE`.
- **The launch event comes after the host call returns.** `Events.FinishedGameplayContentConfigure` fired with `Success` and `Network.IsInSession()` true in each start.

## Method

1. Start Civ VI with the agent players mod on, and wait at the main menu with the lobby closed.
2. In the `Test` state, call `include("PlayerSetupLogic")`. Host a game as steps 4 to 6 of [own-lobby.md](own-lobby.md#method) say, with `MAPSIZE_SMALL`, slots 0 and 1 set to `SS_TAKEN`, and slots 2 to 5 set to `SS_COMPUTER`.
3. On turn 1, print each major player's `IsHuman()` in `InGame`. Call `Events.ExitToMainMenu()`, and host again.
4. Repeat with a handler for `LuaEvents.JoiningRoom_Showing` that closes `ContextPtr:LookUpControl("/FrontEnd/JoiningRoom")` with `UIManager:DequeuePopup`.
5. After each start, read the `Game Mode` lines in `Modding.log`, and check for a new folder in `dumps`, beside the `Logs` folder.

## Results

In the order of the starts. Civ VI was restarted after each crash:

| "Joining" screen | Menu entry | After an exit from a game | Reset | Result |
| --- | --- | --- | --- | --- |
| Hidden | In place | No | Yes | Crash as the main menu closed, in `MainMenuState::End` |
| Hidden | Removed | No | No | Turn 1 |
| Hidden | Removed | Yes | Yes | Crash inside the `DequeuePopup` call |
| Left alone | In place | No | No | Turn 1 |
| Left alone | In place | Yes | No | Turn 1 |
| Hidden | In place | Yes | Yes | Loaded as a single-player game |

The third start's crash may have a second cause. The probe had destroyed the menu entry, and `Test.lua` still had a handler that moves it.

On turn 1 of each game that reached it, players 0 and 1 were human, players 2 to 5 weren't, and `PRIVATE_GAME` read `true`.

Date checked: running game on Windows, and the game files, on 2026-12-27.
