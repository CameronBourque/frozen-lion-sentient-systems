# Lobby of the mod's own

Status: confirmed. A screen opened from the mod's main menu button set four seats and started a game with the tuner open, with no call from the tuner. The lobby can hide the game's "joining" screen, report a failed host, start a local game with no connection, and load a save of either kind.

Whether a lobby screen in the mod can give each seat a human, agent, or AI player, and start or load the game from its own buttons. See the [front-end findings](README.md).

The test added its button with a replaced `MainMenu.lua`, as [mod-lua.md](mod-lua.md) describes. A way that leaves that file alone is in [menu-entry.md](menu-entry.md). What `SERVER_TYPE_STEAM` does is in [multiplayer.md](../../tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans).

## Questions

None open.

## What we know now

Confirmed on Windows, 2026-12-22:

- **The Start button hosts and launches the game.** Two games reached turn 1 with no call from the tuner. The tuner answered in both.
- **Each seat gets the player that the lobby chose.** A human or agent seat was `SS_TAKEN` and human in game. An AI seat was `SS_COMPUTER` and a computer player. Only the agent seats had the mark.
- **The native AI didn't play the human and agent seats.** On turn 1, each one's settler and warrior had all their moves.
- **Seat 0 can be an agent.** It is the local player on this machine, so the screen showed that agent's civ.
- **The core mod announces a turn for every human seat.** `AGENT_TURN` printed for a human seat with no mark too, because the core mod doesn't read the mark.
- **A new game sends the same event as a load.** `Events.FinishedGameplayContentConfigure` fired after `Network.HostGame`, with `Success` true. Its handler called `Network.LaunchGame()`.
- **The session starts in the host call.** `Network.IsInSession()` was true when `Network.HostGame` returned.
- **The "joining" screen opens on an event that comes after the launch.** `FrontEnd.lua` opens `JoiningRoom` on `Events.MultiplayerJoinRoomAttempt`. In the second game, that event reached the handlers after the call to `Network.LaunchGame()`.
- **That screen waits for an event that didn't come.** `JoiningRoom.lua` moves on after `Events.MultiplayerJoinGameComplete`. `Lua.log` had no print from its handler in either game.
- **That screen handles a failed join only while it shows.** Its handlers for `MultiplayerJoinRoomFailed` and `MultiplayerGameAbandoned` show the error, leave the session, and close the screen. They do nothing while it is hidden. From game files.
- **The lobby can hide the "joining" screen.** A handler for `LuaEvents.JoiningRoom_Showing` closed it with `UIManager:DequeuePopup`. No "joining" screen was seen, and the map loaded. Left alone, the screen showed until the map loaded.

  Hiding it can also reset the game to single player and crash it, as [joining-screen.md](joining-screen.md#what-we-know-now) shows.
- **A refused host is silent.** With Civ VI started offline, `Network.HostGame` returned with `Network.IsInSession()` false. No join event fired, and the "joining" screen never opened. `Events.FinishedGameplayContentConfigure` still fired, with `Success` true.
- **The lobby can report it.** It checked `Network.IsInSession()` after the host call and showed a message with `LuaEvents.MultiplayerPopup`. The message closed to the lobby, and the lobby closed to the main menu.
- **The menu button can open a submenu.** A **Sentient Systems** entry with a `submenu` table and `ToggleOption` opened **Local** and **Online**, as the game's **Multiplayer** entry does.
- **An entry can gray out when there is no connection.** The `buttonState` function of **Online** disabled it when `Network.IsInternetLobbyServiceAvailable()` was false. `[ICON_CheckFail]` in its label draws the game's red X.
- **The check stays false after a start in offline mode.** With Civ VI started while Steam was in offline mode, the lobby's **Start Game** was gray. It stayed gray after Steam went online with Civ VI still open. After a restart of Civ VI, it was on and started a game. Confirmed, 2026-12-27.
- **Steam leaves Civ VI open when it changes mode.** It did so when it left offline mode. Confirmed, 2026-12-27.
- **Local starts a single-player game.** It hosted with `SERVER_TYPE_NONE`, with Civ VI started offline. The loading screen waited for its button, and no "joining" screen opened. How the seats become human is in [local-human-seats.md](../../tuner/local-human-seats.md).
- **A join that fails after the host is not seen.** No test caused `MultiplayerJoinRoomFailed` or `MultiplayerGameAbandoned`.
- **The lobby's own state can set up, host, and launch the game.** Its script includes `PlayerSetupLogic`, sets up the game when the lobby shows, and calls `Network.HostGame` and `Network.LaunchGame()`. Two games in a row reached turn 1, with an exit between them. Confirmed, 2026-12-28.
- **Closing the lobby resets the game's setup.** With the lobby open, the configuration was a private internet game with the chosen seats and marks. After it closed, `GameConfiguration.IsInternetMultiplayer()` was false and the marks were gone. Confirmed, 2026-12-28.
- **The lobby opens again after a game.** Its code has to be in the file that `ContextPtr:LoadNewContext` loads or in one that replaces a file of the game's, because `include` doesn't find a new file then. See [mod-lua.md](mod-lua.md#what-we-know-now).

### Loading a save

The lobby's **Load** button opened the game's own load screen. Confirmed on Windows, 2026-12-22:

- **The lobby's mode picks the saves.** Local listed the saves in `Saves\Single\`, and Online the ones in `Saves\Multi\`.
- **Both kinds loaded with no call from the tuner.** Each agent's seat was human and marked, no unit of a human seat had moved, and the tuner answered. A local game's seats come from the script in [local-human-seats.md](../../tuner/local-human-seats.md#method).
- **An online save needs the launch handler.** It is the handler that starts a new online game. A local save loads the map without it.
- **The load screen fires the launch event too early.** `Events.FinishedGameplayContentConfigure` fired when the screen opened, with `Success` true and no session. The handler has to check `Network.IsInSession()`.
- **A canceled load has to turn the handler off.** Otherwise it could launch the next game that is hosted. The lobby turned it off when it closed.
- **The main menu's Load Game still works.** After a canceled online load, a local save loaded from **Single Player** with its seats and marks, and the handler didn't launch it.

## Method

1. In a test mod, replace `MainMenu.lua` and add a button that opens a screen, as [mod-lua.md](mod-lua.md#method) says. Restart the game.
2. In the screen, give each of four seats a button that changes its player. Seat 0 is human or agent, and the others are human, agent, or AI.
3. From the screen's **Start** button, send the seats to the `MainMenu` state with a `LuaEvents` call.
4. In the handler in `MainMenu.lua`, run the calls in [game-setup.md](game-setup.md#what-we-know-now), with `GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)` first and `MAP_SIZE` set to `MAPSIZE_TINY`. Leave out the host.
5. Set `PRIVATE_GAME` to true. For each seat, set `SS_TAKEN` or `SS_COMPUTER`, and call `PlayerConfigurations[id]:SetValue("SSP_AGENT", true)` for an agent. Then call `Network.HostGame(ServerType.SERVER_TYPE_STEAM)`.
6. In a handler for `Events.FinishedGameplayContentConfigure`, call `Network.LaunchGame()` once, when `Success` and `Network.IsInSession()` are true.
7. On turn 1, print each major player's `IsHuman()`, slot status, mark, and units' moves in `SentientSystemsCore_UI`.
8. Exit to the main menu, and open the lobby again.
9. To hide the "joining" screen, close `ContextPtr:LookUpControl("/FrontEnd/JoiningRoom")` with `UIManager:DequeuePopup` in a handler for `LuaEvents.JoiningRoom_Showing`. Start a game.
10. After `Network.HostGame`, show a message when `Network.IsInSession()` is false. Quit Civ VI, disconnect the network, start Civ VI, and click **Start**.
11. For the submenu, add an entry with `submenu` and a `callback` that calls `ToggleOption`. In that callback, set `m_internetButton`, `m_crossPlayButton`, and `m_cloudGamesButton` to `nil`, because the submenus share their buttons.
12. For **Local**, call `GameConfiguration.SetToDefaults()` with no game mode, and host with `SERVER_TYPE_NONE`. Leave out `Network.LaunchGame()`.
13. For **Load**, call `GameConfiguration.SetToDefaults`, with `GameModeTypes.INTERNET` for an online game and no game mode for a local one.

	Then call `LuaEvents.MainMenu_SetLoadGameServerType` with `SERVER_TYPE_STEAM` or `SERVER_TYPE_NONE`, and `UIManager:QueuePopup(Controls.LoadGameMenu, PopupPriority.Current)`. Turn on the handler from step 6 for an online game only, and turn it off when the lobby closes.
14. Save a game of each kind, exit to the main menu, and load each one with **Load**. Print the seats.
15. Open the load screen from **Online**, back out, and close the lobby. Load the local save from **Single Player**, then **Load Game**.

## Results

| Game | Seat | Chosen | Slot in game | `IsHuman()` | Mark |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | Human | `SS_TAKEN` | `true` | `nil` |
| 1 | 1 and 2 | Agent | `SS_TAKEN` | `true` | `true` |
| 1 | 3 | AI | `SS_COMPUTER` | `false` | `nil` |
| 2 | 0 to 2 | Agent | `SS_TAKEN` | `true` | `true` |
| 2 | 3 | Human | `SS_TAKEN` | `true` | `nil` |

`PRIVATE_GAME` read `true` in both games.

Starts with the default seats, with and without the "joining" screen:

| Network | "Joining" screen | Clicks | Result |
| --- | --- | --- | --- |
| Online | Hidden | 1 | Turn 1 |
| Disconnected at the main menu | Shown | 1 | Turn 1 |
| Disconnected before Civ VI started | Shown and hidden | 7 | Host refused, no message |
| The same session, reconnected, 2K account signed out | Shown | 1 | Host refused, with the lobby's message |

Loads, with you in seat 0 and agents in seats 1 and 2:

| Save | Loaded from | Launched by the handler | Seats 0 to 2 |
| --- | --- | --- | --- |
| Local, turn 3 | The lobby, Local | No | Human, set by the script |
| Online, turn 1 | The lobby, Online | Yes | Human, from the save |
| Local, turn 3 | The main menu, after a canceled online load | No | Human, set by the script |

Date checked: running game on Windows on 2026-12-22, 2026-12-27, and 2026-12-28, and the game files on 2026-12-22.
