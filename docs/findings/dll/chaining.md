# Loading another mod's DLL from ours

Status: confirmed. In a running game on Windows, our DLL took the `GameCores` row from another mod, loaded that mod's DLL itself, and both worked. DeDesync was the only published mod tested.

How our DLL finds the DLL that another mod named in the row, and loads it so that both mods work. Which mods change the row is in [other-mods.md](other-mods.md#mods-that-change-the-row).

## Questions

None open.

## What we know now

Confirmed on Windows with Civ VI 1.0.12.74, DirectX 11, on 2026-12-23, except where a line says otherwise.

### Finding the old row

- **Our SQL saves the old row before it changes it.** It copies `DllPrefix` and `PackageId` into a table of its own, then changes the row whatever it holds. A `LoadOrder` of 1000 puts it after the mods that use 10 or 100.
- **The game writes the database to a file before it loads the DLL.** The file is `Cache/DebugConfiguration.sqlite` in the game's folder of local data. In five game starts, it was 71 to 1,048 ms old when our DLL read it. The live database [is locked](other-mods.md#gcml-the-gamecore-mod-loader) at that moment.
- **It does so however the player starts the game.** Our DLL found the row after a start from **Create Game** and **Play Now**, and a load from the main menu and the pause menu, with DirectX 11 and 12. The file was [163 to 665 ms old](#results). Confirmed, 2026-12-31.
- **The file follows a change to the mods.** With the test mod turned on at the main menu, the next game's file held its row. With it turned off again, the next game's file held the game's own row. Neither needed a restart.
- **DeDesync once needed a restart.** Turned off at the main menu, it still loaded in the next game. After a restart, it was gone. Confirmed, one game, 2026-12-26.
- **Windows can read the file.** `winsqlite3.dll` in `System32` is SQLite. Our DLL needs no copy of its own.
- **`Mods.sqlite` gives the mod's folder.** It has the path of each mod's `.modinfo` by mod ID. The DLL is in `Binaries/Win64/` beside it.

### Loading it

- **The real DLL loads first, then the other mod's.** The DLLs of the test mod and DeDesync forward most exports to `GameCore_XP2_FinalRelease`, and Windows finds the one that is already loaded.
- **Each export goes to the other mod's DLL if it has one.** Both DLLs answer `DllCreateGameContext` and `DllDestroyGameContext` themselves.
- **Our hooks go in after `DllCreateGameContext` returns.** The test mod added its hooks inside that call, and [ours have to be last](other-mods.md#hooks-on-the-same-functions).

### Beside DeDesync

- **Both mods' changes were in the game's code.** It differed from the file in 115 places. Five were our hooks, and none of the functions that ours checks was changed before ours went in.
- **The rounds went on.** Over three rounds, our DLL logged the same 15 requests as the game, in the same order. Each AI request to an agent became a notification.
- **A save and a load worked.** After the load, both were in the code again, and the next round went on.
- **DeDesync shows a warning at the start of a game.** It reads the row, finds our DLL there, and says that it needs its own to apply its fixes. Its fixes were applied all the same. From mod files, and the popup was open in the game.
- **Late switches are much faster with it.** The numbers are in [late-turn-ends.md](../tuner/turns/late-turn-ends.md#in-a-local-game).
- **The repo's DLL loads it too.** With no hooks of ours yet, new games and loads ran beside DeDesync with DirectX 11 and 12, and DeDesync's changes were in the game's code. Confirmed, 2026-12-31.
- **The diplomacy hooks work beside it.** Agents' denouncements [went out at once](../actions/diplomacy/denouncements.md#with-hooks-on-both-functions). Confirmed, one hosted game, 2026-12-31.
- **DeDesync keeps the real DLL loaded.** After our DLL unloaded, the real one stayed. Our DLL removed its hooks from it and added them again in the next game.

## Method

The source is in `tmp/dll-loader/`, which isn't committed.

1. Give the core mod's copy this SQL, with a `LoadOrder` of 1000:

	```sql
	CREATE TABLE IF NOT EXISTS SentientSystemsNextDll (DllPrefix TEXT, PackageId TEXT);
	DELETE FROM SentientSystemsNextDll WHERE EXISTS (SELECT 1 FROM GameCores WHERE GameCore = 'Expansion2' AND DllPrefix <> '<name>');
	INSERT INTO SentientSystemsNextDll SELECT DllPrefix, PackageId FROM GameCores WHERE GameCore = 'Expansion2' AND DllPrefix <> '<name>';
	UPDATE GameCores SET DllPrefix = '<name>', PackageId = '<mod ID>' WHERE GameCore = 'Expansion2';
	```

2. On the first call to an export, load the real DLL. Read the table from `DebugConfiguration.sqlite`, and log the file's age. If the old row isn't the game's own, find the mod's folder in `Mods.sqlite`, and load its DLL.
3. Fill the table of exports from that DLL, and from the real one for any export it lacks. Point `DllCreateGameContext` at a function that calls the other DLL's, then adds our hooks.
4. Make a test mod whose SQL changes the row with no condition, with a `LoadOrder` of 10. Its DLL hooks two functions inside `DllCreateGameContext`, as [other-mods.md](other-mods.md#method) says.
5. Turn the test mod on in the main menu and start a game. Play a round of the turn 96 save, as [hook.md](ai-requests/hook.md#method) says. Turn the test mod off in the main menu, and start another game. Read the log after each start.
6. Delete the test mod, turn DeDesync on, and restart the game. Play three rounds of the turn 96 save, save, load the save, and play a round.
7. Compare the real DLL's `.text` section in the game's memory with the file, and list the places that differ.
8. Turn DeDesync off. Compare the files in the game's folder with a list from before the test.
9. Put the test DLL in the agent players mod. In `MainMenu`, call `Automation.SetAutoStartEnabled(true)`, which presses **Begin Game**. Then call the functions that the screens' buttons run, and read the DLL's log after each start:

	| Start | Calls |
	| --- | --- |
	| **Create Game** | `OnAdvancedSetup()` in `MainMenu`, then `OnStartButton()` in `AdvancedSetup` |
	| **Play Now** | `OnPlayCiv6()` in `MainMenu` |
	| Load from the main menu | `OnLoadSinglePlayer()` in `MainMenu`, then `SetSelected(<index>)` and `OnActionButton()` in the visible `LoadGameMenu` |
	| Load from the pause menu | Queue `/InGame/TopOptionsMenu/LoadGameMenu` as a popup. Make the same two calls, then `OnLoadConfirmModCompatibility()` |

10. Do the same with DirectX 12. Set `SteamAppId` to 289070 in the environment and start `CivilizationVI_DX12.exe`. Without `SteamAppId`, Steam started the DirectX 11 game instead.
11. Build the DLL with `npm run build:dll`, turn DeDesync on, and restart the game. Start from **Create Game**, load a save, and play two turns. Do step 7 after each start. Turn DeDesync off, restart, and start again.

## Results

| Mod with the old row | Rounds | Requests logged by ours and by the game | Result |
| --- | --- | --- | --- |
| The test mod, which changes the row with no condition | 1 | 7 and 7 | Both DLLs' hooks ran, and the round went on |
| DeDesync, version 794 | 3 | 15 and 15 | Both were in the code, and the rounds went on |
| DeDesync, after a save and a load | 1 | 4 and 4 | The same |

DeDesync left nothing in the game's folder, and no crash dump was written.

The repo's DLL, beside DeDesync version 1080. Each load played on from turn 4 to turn 6:

| Game | Start | Exports from DeDesync | Changed places in the code |
| --- | --- | --- | --- |
| DirectX 11 | **Create Game** | 2 | 240 |
| DirectX 11 | Load from the main menu | 2 | 240 |
| DirectX 12 | **Create Game** | 2 | 240 |
| DirectX 12 | Load from the pause menu | 2 | 240 |
| DirectX 11, with DeDesync off | **Create Game** | 0 | 0 |

The game's folder stayed the same, and no crash dump was written.

The age of the database file at each start, with only the game's own row before ours:

| Start | DirectX 11 | DirectX 12 |
| --- | --- | --- |
| **Create Game** | 472 ms and 388 ms | 396 ms |
| **Play Now** | 665 ms | 662 ms |
| Load from the main menu | 164 ms | 163 ms |
| Load from the pause menu | 173 ms | 165 ms |

Each start reached your turn, except the first from **Create Game**, which stayed at **Begin Game** because auto-start was off. No crash dump was written.

Date checked: running game on Windows and the mod's files on 2026-12-23, and the starts from the menus and the repo's DLL in a running game on 2026-12-31.
