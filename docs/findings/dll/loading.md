# DLL loading

Status: confirmed. In a running game on Windows, a mod's DLL loaded in place of the Gathering Storm gameplay DLL and passed every export to it, through six turns, a save, and a reload. With one hook added, it still loaded, played, and loaded again.

How a mod gets the game to load a DLL of its own, and how that DLL uses the game's real one.

## Questions

None open.

## What we know now

Confirmed on Windows with Civ VI 1.0.12.74, DirectX 11, on 2026-12-23, except where a line says otherwise.

### How the game picks the DLL

- **A database row names it.** The game loads `<DllPrefix>_FinalRelease.dll`, with `DllPrefix` from the `GameCores` table of the configuration database. For Gathering Storm, `DLC/Expansion2/Config/Expansion2_Config.xml` sets it to `GameCore_XP2`.

  `PackageId` in the same row names the mod that holds the DLL.
- **A mod can change the row.** A front-end `UpdateDatabase` action ran an SQL `UPDATE` on `DllPrefix` and `PackageId`. The DLL sat in the mod's `Binaries/Win64/` folder, and `<Files>` listed it.
- **The action needs a late load order.** With no `LoadOrder`, the SQL ran before `Expansion2_Config.xml` added the row. It changed nothing and logged no error. With a `LoadOrder` of 1000, it changed the row.
- **The mod needs an action in game.** With only a front-end action, the row named the mod's DLL, and the game loaded its own with no message. After an `<InGameActions>` action was added, the game loaded the mod's.
- **A save made without the mod loads the game's own DLL.** The row still named the mod's DLL. The game loaded the save with no message.
- **A save made with the mod loads the DLL that the mod holds now.** The turn 96 save was made with the core mod, before it had a DLL. With the DLL in a copy of the core mod, the save loaded it.
- **The main menu uses another DLL.** The game loads `GameCore_Base_FinalRelease.dll` at startup, and loads the ruleset's DLL when a game starts. `Modding.log` shows "Unloading Gameplay DLL." and "Reloading Gameplay DLL." at each start and load.

### The real DLL

- **It exports only functions.** Its 157 exports are all code, so a jump can stand in for each one. Most are HavokScript's `lua_` and `hks` functions. From game files.
- **The game's code names two of them.** `CivilizationVI.exe` holds the names `DllCreateGameContext` and `DllDestroyGameContext`, and no file in its folder imports from the gameplay DLL. From game files.

### The pass-through DLL

- **It passes every export on.** Each export is a jump through a table of addresses. The first call to any of them loads the real DLL by its full path and fills the table. All 157 were found.
- **The game plays on it.** A new game reached turn 6, with cities for the AIs, then saved. The tuner stayed open, and the core mod printed its lines.
- **It unloads and loads again.** On the load of the save, the game freed the DLL, and the DLL freed the real one. Both then loaded again, and the game played on to turn 7. No crash dump was written.
- **It can hook the real DLL.** One hook ran through three rounds of the turn 96 save, an exit to the main menu, and a new game, with no crash. See [ai-requests/hook.md](ai-requests/hook.md).
- **It can add hooks from a Lua call in a loaded game.** On turn 96, `DiplomacyManager.SendAction` in `SentientSystemsCore_UI` made our DLL load a second one, which hooked the game mode check. By the DLLs' log, that took about 70 ms.

  It worked in two loads in one run of the game, and the hook [let the rounds go on](ai-requests/hook.md#results). In a load between them, Lua didn't ask, and the second DLL wasn't loaded. No crash dump was written. Confirmed, 2026-12-31.
- **It loads with DirectX 12 too.** In `CivilizationVI_DX12.exe`, new games and loads ran on it, with its hooks on. One save went on for two turns. See [chaining.md](chaining.md#results). Confirmed, 2026-12-31.
- **It adds nothing to the game's folder.** The DLL stays in the mod's folder.

### When the DLL can't work

- **A missing DLL stops each game that uses the mod.** The row named a DLL that wasn't in the mod's folder. A new game, and a save made with the mod, went back to the main menu after about 3 s. A save made without the mod loaded on the game's own DLL. Confirmed, 2026-12-31.

  The game's message was "Error - One or more Mods failed to load content." It names no mod and no file, and no crash dump was written.
- **With the SQL missing too, the game plays on its own DLL.** The `.modinfo` listed both files, and neither was there. The mod stayed on, the row kept the game's own DLL, and a new game reached turn 1 with no message. Confirmed, 2026-12-31.
- **Both files can be added at the main menu.** The next game loaded the mod's DLL, with no restart. Confirmed, 2026-12-31.
- **Bytes that don't match leave the game alone.** The DLL expected one wrong byte in the function it hooks. It logged that the code isn't the build it knows, and hooked nothing. The game played to turn 5.
- **The mod whose SQL runs first wins.** A test mod changed the row first, with a `LoadOrder` of 10. Its DLL loaded, and the core mod's didn't. Both mods' SQL changed the row only while `DllPrefix` was `GameCore_XP2`, so the later one did nothing. The game gave no message.

  SQL that [saves the old row](chaining.md#finding-the-old-row) avoids this.
- **The core mod can read who won.** `DB.ConfigurationQuery` on `GameCores` works in `SentientSystemsCore_UI` during a game. The row named the other mod's DLL and ID. It can also read [whether our hooks are on](status.md).
- **Other DLL mods do the same.** Civ6AssetsLimitFix, Steam Workshop item 3806322238, changes the row with a `LoadOrder` of 10 and the same condition. It wasn't turned on, because its DLL holds code that replaces `DatabaseDLL_FinalRelease.dll` in the game's folder. From mod files.
- **The file is locked until the next game starts.** After an exit to the main menu, the game still held the DLL, and it couldn't be replaced. After a restart, it could.

## Method

The source is in `tmp/dll-loader/`, which isn't committed.

1. List the real DLL's exports with their ordinals. Generate a `.def` file with the same names and ordinals, and one assembly stub for each that jumps through a table. Don't quote the names in the `.def` file, because the quotes become part of the names.
2. On the first call to a stub, save the argument registers, load `<game>\DLC\Expansion2\Binaries\Win64\GameCore_XP2_FinalRelease.dll` by its full path, and fill the table with `GetProcAddress`. In `DllMain`, free the real DLL on unload, unless the process is ending.
3. Write a line to a log file when the DLL loads, when the real one loads, and when the DLL unloads. Outside the game, check that `GetProcAddress` finds every name in the built DLL.
4. Make a test mod with the DLL, a front-end `UpdateDatabase` action with a `LoadOrder` of 1000, and an in-game action that changes nothing. The SQL is:

	```sql
	UPDATE GameCores SET DllPrefix = '<name>', PackageId = '<mod ID>' WHERE GameCore = 'Expansion2' AND DllPrefix = 'GameCore_XP2';
	```

5. Restart the game. If `Modding.GetInstalledMods()` in `MainMenu` lists the mod as not enabled, call `Modding.EnableMod(handle)` and restart again. Read the row with `DB.ConfigurationQuery("SELECT * FROM GameCores")`.
6. Host a game as [game-setup.md](../lua/front-end/game-setup.md#what-we-know-now) says. List the game process's modules whose names start with `GameCore`, and read the DLL's log.
7. Play five turns, save, exit to the main menu, load the save, and play a turn. Then load a save made without the mod, and list the modules again.
8. To test a mismatch, change one byte that the DLL expects, and play four turns. Read its log.
9. To test a missing DLL, list the DLL and the SQL in the `.modinfo` of a copy of the agent players mod, and leave the DLL out. Start a new game, load a save made with the mod, and load one made without it.
10. Delete the SQL from the copy, restart the game, and start a new game. Exit to the main menu, add both files, and start another.
11. To test another DLL mod, add a second test mod with a DLL name of its own and a `LoadOrder` of 10. Start a game with both on, list the modules, and read the row in `SentientSystemsCore_UI`.

## Results

| Test mod | Row in `MainMenu` | Gameplay DLL in game |
| --- | --- | --- |
| Front-end action with no `LoadOrder` | `GameCore_XP2` | The game's own |
| Front-end action with a `LoadOrder` of 1000 | The mod's | The game's own |
| The same, with an in-game action | The mod's | The mod's, and the real one through it |
| The same, on the load of its own save | The mod's | The mod's, and the real one through it |
| The same, on the turn 96 save made without the mod | The mod's | The game's own |
| A copy of the core mod with the DLL, on the turn 96 save | The mod's | The mod's, and the real one through it |
| The same, with one wrong byte expected | The mod's | The mod's with no hook, and the real one through it |
| A copy of the agent players mod, with the SQL and no DLL | The mod's | None. The game goes back to the main menu |
| The same, on a save made without the mod | The mod's | The game's own |
| The same, with no SQL and no DLL | `GameCore_XP2` | The game's own |
| The same, with both added at the main menu | The mod's | The mod's, and the real one through it |
| A copy of the core mod with the DLL, and a second DLL mod that runs first | The second mod's | The second mod's, and the real one through it |
| The agent players mod after `npm run build:dll`, in a new game to turn 4 and on its save | The mod's | The mod's, and the real one through it |
| The same, not built | `GameCore_XP2` | The game's own |

A new game reached turn 1 in 26 s with the mod's DLL, in one run. With the game's own, it took 26 s and 27 s.

Civ6DllLoader was in the game's folder in the runs of 2026-12-31, with no plugin on. Its log covers the starts after the last restart, one with a missing DLL among them, and says that it passed each one on to the game.

Date checked: running game on Windows and the game files on 2026-12-23, and the missing DLL, the repo's build, DirectX 12, and the hooks from a Lua call in a running game on 2026-12-31.
