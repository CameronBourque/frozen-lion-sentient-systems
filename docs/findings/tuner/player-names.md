# Player names in human seats

Status: confirmed. The `NICK_NAME` value of a player's configuration names a human seat, before the host and in a running game. The name survives the launch, a save, and a load. In a single-player game, the game shows the leader's name instead.

How to name the people and agents of a hosted game, and what the game shows with no name. How to host the game is in [multiplayer.md](multiplayer.md#method).

## Questions

None open.

## What we know now

Confirmed on Windows, 2026-12-29:

- **`SetHotseatName` works only in hotseat.** In the `INTERNET` game mode, it changed nothing and raised no error. After `GameConfiguration.SetGameMode(GameModeTypes.HOTSEAT)`, it set the name.
- **`SetValue("NICK_NAME", name)` works in a hosted game.** `GetNickName()`, `GetPlayerName()`, and `GetSlotName()` returned the name at once in `INTERNET` mode.
- **Your own name comes with the host.** Your seat's name was empty before `Network.HostGame`, and your multiplayer name right after it. No script of the game's reads that name before a host. From game files.
- **A seat with no name stays empty.** An agent's `GetPlayerName()` was empty in the session and in game.
- **The leader is known only in game.** With random leaders, `GetLeaderName()` was empty in the session of a new game, and set on turn 1.

### Changing a name in a running game

- **The UI states read the new name at once.** `SetValue` ran in the agent players mod's UI state, and the seat stayed human.
- **The gameplay side keeps the old name until a broadcast.** `GameCore_Tuner` still read the old name 8 s after the change. `Network.BroadcastPlayerInfo` for any one player sent every changed name.
- **The gameplay side can't set it.** A player configuration has no `SetValue` there.
- **A war notification uses the gameplay side's name.** With a rename that wasn't broadcast, it gave the old name, and nothing for an agent that had none. After a broadcast, it gave the new one.

### In a single-player game

- **`GetPlayerName()` always gives the leader's name.** It returned the leader's text key for your seat, as for a native AI. `Locale.Lookup` turns the key into the name.
- **A name set in the running game is only in `GetNickName()`.** Both sides read it there after a broadcast, and `GetPlayerName()` still gave the leader's name.
- **Your name from before the host is lost.** The local player's `NICK_NAME` was empty on turn 1.
- **The other seats keep theirs.** In a [local game](local-human-seats.md#from-a-hosted-games-setup), two agents had the names set before the host on turn 1, and after a save and a load. Confirmed, 2026-12-31.
- **A war notification uses the leader's name.** In a local game, an agent named "Typed 1" declared war, and the notification said "Gilgamesh has declared war on Gandhi." Confirmed, 2026-12-31.

### Where the game shows it

For a human player in multiplayer, `PlayerSupport.lua` and `LeaderIcon.lua` add the player name in parentheses after the leader's. An agent named after its leader then reads as "Dido (Dido)". From game files.

### Default names in hotseat

`StagingRoom.lua` names each human seat with `LOC_HOTSEAT_DEFAULT_PLAYER_NAME`, which is "Player", and a number. `UpdateAllDefaultPlayerNames` counts the seats that still have a default name, and numbers them again from 1 when a seat changes.

The box in `EditHotseatPlayer.xml` takes up to 32 characters. An empty name turns off its **Accept** button. From game files.

## Method

1. Set up a hosted game as [multiplayer.md](multiplayer.md#method) says, with slots 0 to 3 set to `SS_TAKEN`. In `MainMenu`, call `SetHotseatName` for players 1 and 2, and print each seat's names.
2. Call `PlayerConfigurations[id]:SetValue("NICK_NAME", name)` for players 1 and 2, and leave player 3 with no name. Print the names before the host, right after it, and in `InGame`.
3. In `SentientSystemsAgents_UI`, set the names of players 2 and 3. Print the names there and in `GameCore_Tuner`.
4. In `GameCore_Tuner`, call `SetHasMet` for each pair of players.
5. In `SentientSystemsCore_UI`, call `SentientSystems_DeclareWar(id, 0)` for players 2 and 3. After 4 s, print your notifications with `NotificationManager.GetList(0)`.
6. Call `Network.BroadcastPlayerInfo(2)`, and print the names in `GameCore_Tuner` again.
7. Set player 1's name, broadcast it, and declare war from player 1. Print your notifications again.
8. Save, exit to the main menu, and load the save as [human-seat-saves.md](human-seat-saves.md#method) says. Print the names in the session, in `InGame`, and in `GameCore_Tuner`.
9. Set your seat's name in `MainMenu`, start a single-player game, and print its names. Set the name again in `SentientSystemsCore_UI`, broadcast it, and print the names there and in `GameCore_Tuner`. Delete the save.

## Results

The notifications of three wars on you, on turn 1:

| Agent | Name in the UI states | Name on the gameplay side | Notification |
| --- | --- | --- | --- |
| Player 2 | Renamed Agent | Lobby Agent | "Lobby Agent has declared war on" and your name |
| Player 3 | Peter | Empty | " have declared war on" and your name |
| Player 1 | Dido | Dido | "Dido has declared war on" and your name |

After the load, players 1, 2, and 3 had the last names that they were given, on both sides.

Date checked: running game on Windows, and the game files, on 2026-12-29, and a local game on 2026-12-31.
