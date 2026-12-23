# Lobby of the mod's own

Status: open. A screen opened from the mod's main menu button set four seats and started a game with the tuner open, with no call from the tuner. How to close the game's "joining" screen, and how to load a save, are not tested.

Whether a lobby screen in the mod can give each seat a human, agent, or AI player, and start the game from its own button. See the [front-end findings](README.md).

How a mod adds the button and the screen is in [mod-lua.md](mod-lua.md). What `SERVER_TYPE_STEAM` does is in [multiplayer.md](../../tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans).

## Questions

1. Can the lobby start the map without showing the "joining" screen?
2. Does a failed start return to the menu?
3. Can a button of the mod's own load a save with agents?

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
- **The lobby opens again after a game.** The host code has to be in the replaced `MainMenu.lua`, as [mod-lua.md](mod-lua.md#what-we-know-now) explains.

## Method

1. In a test mod, replace `MainMenu.lua` and add a button that opens a screen, as [mod-lua.md](mod-lua.md#method) says. Restart the game.
2. In the screen, give each of four seats a button that changes its player. Seat 0 is human or agent, and the others are human, agent, or AI.
3. From the screen's **Start** button, send the seats to the `MainMenu` state with a `LuaEvents` call.
4. In the handler in `MainMenu.lua`, run the calls in [game-setup.md](game-setup.md#what-we-know-now), with `GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)` first and `MAP_SIZE` set to `MAPSIZE_TINY`. Leave out the host.
5. Set `PRIVATE_GAME` to true. For each seat, set `SS_TAKEN` or `SS_COMPUTER`, and call `PlayerConfigurations[id]:SetValue("SSP_AGENT", true)` for an agent. Then call `Network.HostGame(ServerType.SERVER_TYPE_STEAM)`.
6. In a handler for `Events.FinishedGameplayContentConfigure`, call `Network.LaunchGame()` once, when `Success` and `Network.IsInSession()` are true.
7. On turn 1, print each major player's `IsHuman()`, slot status, mark, and units' moves in `SentientSystemsCore_UI`.
8. Exit to the main menu, and open the lobby again.

## Results

| Game | Seat | Chosen | Slot in game | `IsHuman()` | Mark |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | Human | `SS_TAKEN` | `true` | `nil` |
| 1 | 1 and 2 | Agent | `SS_TAKEN` | `true` | `true` |
| 1 | 3 | AI | `SS_COMPUTER` | `false` | `nil` |
| 2 | 0 to 2 | Agent | `SS_TAKEN` | `true` | `true` |
| 2 | 3 | Human | `SS_TAKEN` | `true` | `nil` |

`PRIVATE_GAME` read `true` in both games.

Date checked: running game on Windows, and the game files, on 2026-12-22.
