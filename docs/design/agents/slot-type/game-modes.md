# Game modes

Which game mode each mix of players runs in, and the turn styles and saves of the mod's own games. Part of the [agent slot type](README.md).

| Players | Game mode | Status |
| --- | --- | --- |
| One agent against the native AI | Single player, with the agent in the human slot | Built in the [MVP](../../../roadmap/phase-2/README.md) |
| You, agents, and the native AI | **Local**, with you and each agent in a human seat | Planned for [phase 4](../../../roadmap/phase-4/README.md) |
| Several people on one computer, agents, and the native AI | **Local**, one at a time | Planned, with no test yet of a second person at the keyboard |
| Agents only | **Local**, with an agent in player 0's seat too | Planned for [phase 6](../../../roadmap/phase-6/README.md), not tested |
| People on several computers | **Online**, a menu of its own | Not planned yet |

Hotseat holds no agents, because the game [closes the tuner](../../../findings/tuner/multiplayer.md#hotseat) there.

## Local

**Local** is the lobby's only choice for now. The mod starts one of two kinds of game for it:

1. **A hosted game,** when the 2K account is connected. It is private.
2. **A local game,** when the hosted game can't start. It is a single-player game whose [seats the agent players mod makes human](../../../findings/tuner/local-human-seats.md). It needs no connection to 2K, but the agents' models still need one to their provider.

A local game [takes a hosted game's mode](../../../findings/tuner/local-game-mode.md) once it has loaded, or an AI's deal to an agent would stop its round for good. It then plays as a hosted game does, with any rules and no DLL of ours.

A hosted game that is running [goes on when the network drops](../../../findings/tuner/offline-hosting.md#what-we-know-now). A save loads as either kind, so you can go on with a hosted game while 2K is out of reach.

The game's "joining" screen stays up, because [hiding it can crash the game](../../../findings/lua/front-end/joining-screen.md).

Both kinds share the lobby, the agents' marks, the orders, the turn ends, the turn styles, and the saves. Three parts differ:

| Part | Hosted game | Local game |
| --- | --- | --- |
| Start and load | The `INTERNET` game mode and `SERVER_TYPE_STEAM` | The `SINGLEPLAYER` game mode and `SERVER_TYPE_NONE` |
| Human seats | Set before the host | [Set by the mod](../turn-loop/turn-ends.md) at each load |
| Game mode in the running game | `INTERNET` | `INTERNET` too, set by the mod once the loading screen closes |

## Starts and loads

The main menu entry starts every game of the mod's, new or loaded. The lobby and its load screen ask it to with a `LuaEvents` call, and `SentientSystemsAgents_GameStart.lua` picks the kind of game, opens the session, and launches it.

- **It launches only its own games.** The [event that a launch waits for](../../../findings/lua/front-end/own-lobby.md#what-we-know-now) also fires for games from the game's own screens.
- **A load in a game goes through the main menu.** A hosted game [can't load another in place](../../../findings/lua/in-game-load.md#a-load-in-the-game). `SentientSystemsAgents_InGameLoad.lua` stores the save and exits, and the main menu entry loads it once.
- **The pause menu gets a Load Game button.** Only a game with one person has it. The game hides its own in multiplayer, which a local game counts as.
- **A refused host becomes a local start.** The mod leaves the game, or [the next one hangs](../../../findings/lua/in-game-load.md#a-save-that-cant-be-opened). It then changes only the game mode, which [keeps the lobby's choices](../../../findings/tuner/local-human-seats.md#from-a-hosted-games-setup).

## Turn styles

You pick simultaneous, dynamic, or one at a time in the lobby. The agent players mod sets the style through [its own game data](../../../findings/tuner/turns/turn-style-data.md#the-setting), in the same way for both kinds of game, and the save keeps it. To change the style of a running game, change the setting, save, and load.

- **Simultaneous is the default.** The agents think while you play. One at a time, you [wait for each agent's whole turn](../../../findings/agent-runs/beside-you.md#what-we-know-now).
- **Several people on one computer play one at a time,** because they share its screen. The lobby offers them no other style.
- **The style stays when the second person's seat goes.** You can then pick another one.

The lobby shows the style with the [game settings](agent-option.md#game-settings), as **Turn Style**. It is a row in the setup database that supports no game mode, so the game's own screens leave it out. Only the lobby [lets it through](../../../findings/lua/front-end/game-setup.md#what-we-know-now).

The setting is the game configuration value `SENTIENT_SYSTEMS_TURN_STYLE`. It holds the game's own name for the mode, which the agent players mod writes to its turn data:

| Turn style | In the lobby | Value |
| --- | --- | --- |
| Simultaneous | **Simultaneous Turns** | `TURNMODE_SIMULTANEOUS` |
| Dynamic | **Dynamic Turns** | `TURNMODE_DYNAMIC` |
| One at a time | **Sequential Turns** | `TURNMODE_SEQUENTIAL` |

The names in the lobby are the game's own text, so they follow its language. **Sequential Turns** comes from the notification that two people at war get.

A game with no value keeps its own turns, so an ordinary game doesn't change.

## Saves

- **Each menu has its own folder.** Saves go to `Saves/Sentient Systems/Local/`, whichever kind of game made them. The load menu lists that folder. **Online** gets its own beside it, so the two never mix. See [shared-saves.md](../../../findings/tuner/shared-saves.md#a-folder-of-the-mods-own).
- **The game's own screens do the saving and loading.** In the mod's games, the pause menu's save and load screens open on that folder. The lobby's **Load Game** opens the same load screen.
- **Load Game is always on in the lobby.** A wrong setting there doesn't matter, because the save brings its own.
- **The Cloud box is off in both screens.** A save to the cloud goes to no folder, so the lobby wouldn't list it.
- **Only the mod's games change.** A game with a [turn style](#turn-styles) gets the changed screens each time it loads, and an ordinary game gets the game's. No option of the player's changes, so a crash leaves nothing to put back.
- **A quicksave is written twice.** The game writes its own, and the agent players mod then saves `quicksave` in the mod's folder. A new quicksave writes over the last one, as in the game. The load screen leaves out the game's, because it can be from an ordinary game.
- **The save screen shows only the list that it asked for.** The game sends each list of files to every script, so the mod's list of autosaves would otherwise replace the one on the open screen.

### Autosaves

In its games, the agent players mod writes the autosaves, in the same way as Civ VI does for other games:

- **They follow the player's settings.** The mod saves when your turn begins, as often as `AutoSaveFrequency` says. After each autosave, it deletes that game's oldest ones past `AutoSaveKeepCount`, by date.
- **A turn is autosaved once.** A turn that [begins again](../../../findings/actions/end-turn.md) isn't saved again. Neither is the turn that you load a save on, because that save can be from the middle of the turn.
- **An autosave's name has only the turn,** such as `AutoSave_0007`. A turn that you play again after a load writes over the old one.
- **The last game's autosaves are kept until the next new game.** Civ VI moves them to `auto/prev`. A mod [can't move files](../../../findings/tuner/autosaves.md#the-mods-own-autosaves), so it takes turns between two folders, `auto/1` and `auto/2`. The current one has the newest autosave.

  The first autosave of a new game empties the other folder and goes there. A loaded game goes on in the current one.
- **The Autosaves box lists the current folder.** Civ VI doesn't list `prev` either. To load an autosave of the game before, move its file to `Saves/Sentient Systems/Local/`.
- **The game's own autosave is off in the mod's games.** The mod adds 900000 to `AutoSaveFrequency`, so the value still holds the player's setting. If the mod has no folder to save to, the game's autosave stays on.
- **The player's setting is back in the pause menu.** The options screen opens from there, so it shows the setting, and the player can change it. The game's autosave goes off again when the menu closes.
- **Other games keep their autosaves.** The mod [puts the setting back](../../../findings/tuner/autosaves.md#a-switch-for-the-mods-games-only) on every way out of its own games. After a crash, the main menu puts it back at the next start.

## Online

When we add **Online**, the **Sentient Systems** entry gets a submenu with **Local** and **Online**. The mod has to build it, because `Test.lua` can't call the main menu's own submenu code. The **Online** lobby also shows the **Game Name** and **Kick Voting** settings, which the local one [hides](agent-option.md#game-settings).

In an online game, each computer has one person, so a seat can't go to a second person on the same computer. The turn styles can stay the same. Whether the bridge can reach such a game is a [risk](../../../risks/connection.md) of its own.

## Decisions

| Decision | Reason |
| --- | --- |
| One agent against the native AI runs in single player, with the agent in the human slot | The tuner stays open in single player |
| **Local** starts a hosted game first, and a local game as the backup | The hosted game is the one tested most. The backup keeps the mod playable with no 2K account |
| A local game gets a hosted game's mode, not hooks in a DLL | It works with any rules, game version, and other DLL mod, so nothing can keep a local game from starting |
| The mode goes out once the loading screen closes | [Any earlier, it closes the tuner](../../../findings/tuner/local-game-mode.md#what-we-know-now) |
| The mod's data sets the turn style, not the game's own setting | The game's setting does nothing in a local game, and a load of a hosted game loses it |
| The turn style is a row in the setup database, not a dropdown that the lobby builds | The game's setup scripts draw it, set its default, and move it to an allowed style, as they do for every other setting |
| No game mode supports that row | With one, the game's own screens would write its default into ordinary games and change their turns |
| The main menu entry starts the games, not each screen | It stays loaded for as long as the front end does, so one launch handler covers the lobby, its load screen, and any other way in |
| The load screen sends one request, in the lobby or in a game | Whichever side listens knows how to load from there |
| Saves split by menu, not by the kind of game or the number of people | One file loads as either kind, so only online games have to stay apart |
| The mod changes the game's save and load screens, and has none of its own | The game's files draw and run them, so a game update reaches them too. [Two overrides](../../../findings/lua/save-screens.md#the-save-screen) set the folder |
| The mod adds its own quicksave after the game's | The key's script [can't be replaced in part](../../../findings/lua/save-screens.md#quicksaves), and the expansions already replace the button's |
| The agent players mod writes the autosaves in its own games | The game's autosave folders can't be moved |
| Old autosaves go by date, not by turn | After a load of an earlier turn, the newest autosave has the lowest turn |
| The main menu repairs the autosave setting, not each ordinary game | Every start of the game goes through it, so the setting is right before any game or options screen opens |
| Two autosave folders that take turns | They keep the last game's autosaves for one more game, as Civ VI does, and need no file moved |
| No LAN games with separate clients | Simultaneous turns cost a game copy per agent |
