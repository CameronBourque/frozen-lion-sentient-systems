# Phase 4: setup steps

The done steps of [phase 4](../README.md) that test how a game with agents is set up and started.

## Setup screen game mode

Pull request: docs: test a game mode on the setup screen.

It found that a mod adds a game parameter and a game mode to the setup screen with front-end data alone, and that in-game Lua reads the choice after a reload.

- **On the screen.** A test mod's `UpdateDatabase` action added a game parameter to the game options list and a game mode to the **Game Modes** section, with no Lua.
- **In game.** `GameConfiguration.GetValue` read the ticked mode as `true` and the untouched parameter as `false` on turn 1. Both read the same after a save, a cleared configuration, and a load.
- **Mode icon.** The mode's icon is named `ICON_` and its `ParameterId`, in any case. The icon row needs an atlas of the mod's own, because an atlas from the Barbarian Clans mode loads later.
- **Restart.** A change to front-end data loads only after a restart.

Where the results live:

- The method and results are in [findings/lua/setup-screen/game-mode.md](../../../findings/lua/setup-screen/game-mode.md).

## Agent option test

Pull request: docs: test an Agent option on the setup screen.

It found three ways to mark one player as an agent that the UI state reads after a reload, and that the setup screen can't offer an **Agent** choice with data alone.

- **Marks.** A player property that gameplay Lua writes, a player configuration value that UI Lua writes, and a modifier attached with `AttachModifierByID` each marked one player and survived a reload.
- **Set before the host.** A configuration value written in `MainMenu` after the setup and before the host read `true` in game for that player only, and after a reload.
- **Slot option.** A mod's player parameter reaches the setup logic, which writes its default for each slot, but **Advanced Setup** draws no control for it.
- **Player-type dropdown.** It is a fixed Lua table in the multiplayer staging room, and single player has none, so an **Agent** choice needs a replaced front-end screen.
- **Mod on.** A new mod can start turned off, and `Modding.EnableMod` and a restart turn it on.

Where the results live:

- The marks are in [findings/lua/setup-screen/player-marks.md](../../../findings/lua/setup-screen/player-marks.md).
- The slot option and the dropdown are in [findings/lua/setup-screen/slot-options.md](../../../findings/lua/setup-screen/slot-options.md).
- The answer to question 4 of the computer slot test, and the dropdown result, are in [design/agents/slot-type/computer-slot-test.md](../../../design/agents/slot-type/computer-slot-test.md).
- The setup screen findings moved into [findings/lua/setup-screen/](../../../findings/lua/setup-screen/README.md).

## Front-end screen hook

Pull request: docs: test a front-end screen hook.

It found that a mod runs Lua in the front end by replacing a screen's Lua file, and that a main menu button from the mod opens a screen of its own.

- **Replaced screen.** A front-end `ImportFiles` action with the mod's own `MainMenu.lua` replaced the game's file, and ran in the `MainMenu` state on the first boot.
- **Own button.** An entry added to the main menu loaded a screen of the mod's own as a new context, and opened and closed it. The game's own entries still worked.
- **Restart.** New front-end files load only after a restart.
- **Conflict.** A Workshop mod replaces the same file, and which copy wins is not tested.

Where the results live:

- The results are in [findings/lua/front-end/mod-lua.md](../../../findings/lua/front-end/mod-lua.md).
- The front-end findings moved into [findings/lua/front-end/](../../../findings/lua/front-end/README.md).

## Game hosted by the bridge

Pull request: docs: test a game hosted by the bridge.

It found that the bridge can host a game from the main menu with marked agent slots, and that the marks survive a reload and rebuild the hold-back.

- **Marks.** `PlayerConfigurations[id]:SetValue` in `MainMenu`, after the preset's setup and before the host, marked two computer slots with no player parameter loaded.
- **Hold-back.** The IDs read from the marks in `SentientSystemsCore_UI` held back the native AI for those players. An unmarked computer player kept playing.
- **Reload.** The marks read the same after a reload. The hold-back handler was gone, and adding it again from the marks held the players back.

Where the results live:

- The results are in [findings/lua/slots.md](../../../findings/lua/slots.md#what-we-know-now).
- The mark with no player parameter is in [findings/lua/setup-screen/player-marks.md](../../../findings/lua/setup-screen/player-marks.md#what-we-know-now).

## Lobby of the mod's own

Pull request: docs: test a lobby of the mod's own.

It found that a menu button of the mod's own can set up, start, and load a game with human, agent, and AI seats, with the tuner open and no call from it.

- **Local and Online.** A submenu offers both. **Online** hosts with `SERVER_TYPE_STEAM`, and grays out when there is no connection.
- **Local games.** A single-player game needs no 2K account or connection. The mod makes the agents' seats human after each load, and the players take their turns one at a time.
- **The "joining" screen.** The lobby can hide it, but doing so [can crash the game](../../../findings/lua/front-end/joining-screen.md). It can report a host that the game refused.
- **Load.** The lobby opens the game's own load screen for either kind of save. The main menu's **Load Game** still works.
- **Not tested.** A second person in a local game, and a join that fails after the host.

Where the results live:

- The lobby is in [findings/lua/front-end/own-lobby.md](../../../findings/lua/front-end/own-lobby.md).
- The human seats of a local game are in [findings/tuner/local-human-seats.md](../../../findings/tuner/local-human-seats.md).
- The load screen is in [findings/tuner/human-seat-saves.md](../../../findings/tuner/human-seat-saves.md#from-the-games-load-screen).

## Private and offline hosting

Pull request: docs: test private and offline hosting.

It found that `PRIVATE_GAME` doesn't hide a hosted game on your own network, and that a local game plays with Steam in offline mode.

- **On your network.** The LAN tab of Steam's server browser listed the game with `PRIVATE_GAME` on and off.
- **For a Steam friend.** A friend who doesn't own Civ VI saw no way to the game, with `PRIVATE_GAME` off.
- **Offline.** A local game started and played three rounds with Steam in offline mode. A hosted game was refused.
- **Network drop.** A hosted game went on for 18 rounds with the network off, and its Steam server reconnected by itself.
- **Defeat during a switch.** An agent defeated in its switch left the screen on its seat, and the native AI played yours.
- **Not tested.** Whether someone who owns Civ VI can find or join the game, and whose seat they would take.

Where the results live:

- Who can find the game, and the open questions, are in [findings/tuner/hosted-game-search.md](../../../findings/tuner/hosted-game-search.md).
- What works offline is in [findings/tuner/offline-hosting.md](../../../findings/tuner/offline-hosting.md).
- The defeat is in [findings/tuner/human-seats.md](../../../findings/tuner/human-seats.md#what-we-know-now).
- The risks are in [risks/games.md](../../../risks/games.md).
