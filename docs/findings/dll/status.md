# How the core mod sees our hooks

Status: confirmed. In a running game on Windows, Lua read whether our hooks were on in five setups, and which mod's DLL the row named.

How the core mod can tell from Lua that our DLL works, that it hooked nothing, or that another DLL took its place.

## Questions

1. How can the core mod tell that another mod added a hook after ours? Our hooks still count as on, and [such a hook can stop the round](other-mods.md#hooks-on-the-same-functions).
2. How can the core mod tell that Civ6DllLoader ignored our row, when the `DllLoader` table is there with no plugin on?

## What we know now

Confirmed on Windows with Civ VI 1.0.12.74, DirectX 11, on 2026-12-23, except where a line says otherwise.

### Whether our hooks are on

- **Our DLL can answer through a function that Lua already has.** `DealManager.HasPendingDeal(from, to)` calls the function at `0x58ab20`. Our DLL hooks it, and answers `HasPendingDeal(-7331, 1)` with true. Every other call goes to the game's own function.
- **Without our hook, the answer is false.** No player has these numbers. The game's function checks that a player's number is under 65 before it uses it, so the call is safe. The check is from game files.
- **It is the last hook to go in.** It answers true only when all the others are on. When one is refused, the DLL doesn't add it.
- **Real deals still work.** One round of the turn 96 save went on with the hook, and our DLL logged the same 7 AI requests as the game.

### Both DLLs in one game

Confirmed on Windows with DirectX 11, on 2026-12-31. The DLLs are the diplomacy DLL and a second one for local games, both from [commit `d66b468`](https://github.com/CameronBourque/frozen-lion-sentient-systems/tree/d66b4684/packages/agents/dll). Lua asks each with an action type of its own.

- **Lua can ask for the local game DLL while the game loads.** The agent players mod's UI script asked as it loaded, and got true. That came before `LOAD_READY`, in a new game and after a load.
- **Only a local game loads it.** In a hosted game with two agents and in an ordinary one, the log named only the diplomacy DLL.
- **Denouncements go out at once beside it.** Three in a local game each took 32 ms.
- **One wrong hash stops only its own hooks.** Lua got false for the local game DLL and true for the diplomacy DLL, and three denouncements still took 32 ms each.
- **The files stay locked at the main menu.** After an exit from a game, Windows refused to write the local game DLL until the program closed.

### What took our place

- **The row names the DLL that the game was told to load.** `DB.ConfigurationQuery` on `GameCores` gives the mod's ID, and `Modding.GetInstalledMods()` gives its name.
- **Our row with no hooks has two causes.** The game's code isn't the build that our DLL knows, or a loader ignored the row and refused our plugin.
- **With no `DllLoader` table in Lua, it's the first cause.** Civ6DllLoader adds the table to `SentientSystemsCore_UI`. It was there in both runs with the loader, and in none of the others.
- **The table doesn't mean that a plugin is on.** The loader stays in the game's folder after the mod that installed it is turned off. The table was there in a game with no plugin on, where our DLL loaded through the row and its hooks were on. Confirmed, 2026-12-31.
- **Lua can't name the plugin that blocked ours.** The loader writes the reason to `Civ6DllLoader_Loader.log`, which Lua can't read.

## Method

The source is in `tmp/dll-loader/`, which isn't committed.

1. Add the hook at `0x58ab20` to the DLL and the plugin of [loader-plugin.md](loader-plugin.md#method), after the other hooks.
2. In `SentientSystemsCore_UI`, print `HasPendingDeal(-7331, 1)`, and `HasPendingDeal(-7331, 2)` as a control. Print the `Expansion2` row of `GameCores` with the mod's name, and `type(DllLoader)`.
3. Run it in the turn 96 save, before and after one round. Compare our log with the game's, as [loader-plugin.md](loader-plugin.md#method) says.
4. Run it in a new game with a DLL that expects one wrong byte in each function.
5. Run it with a test mod that changes the row with a `LoadOrder` of 2000, after ours. Its DLL must load the real one itself. The first version didn't, and the game crashed at the start.
6. Turn Civ6 Performance (Full) on, let it install the loader, and run it with our plugin on. Then add a plugin that hooks `0x187660` and loads before ours, and run it in another new game. Remove the loader as [loader-plugin.md](loader-plugin.md#method) says.
7. For both DLLs, build that commit, and set up a new game in `MainMenu` as [game-setup.md](../lua/front-end/game-setup.md#what-we-know-now) says, and give the seats the [lobby's marks](../../design/agents/slot-type/agent-option.md). Host it with `SERVER_TYPE_NONE`, and again with `SERVER_TYPE_STEAM`.

   In each game, send the denouncements of [denouncements.md](../actions/diplomacy/denouncements.md#method), step 7, and time them with `Automation.GetTime()`. Play rounds with `SentientSystems_EndTurn` for each agent. Save the local game, and load it with `SERVER_TYPE_NONE`.
8. For the wrong hash, close the game and change one byte of the hash for `0x653280` in the built `SentientSystemsLocalGame.dll`. Put the file back after the run.

## Results

The control was false in every run.

| Setup | `HasPendingDeal(-7331, 1)` | Mod in the row | `DllLoader` |
| --- | --- | --- | --- |
| Our DLL through the row | true | Ours | nil |
| Our DLL with a wrong byte | false | Ours | nil |
| Another mod's SQL after ours | false | The other mod | nil |
| Our plugin in the loader | true | Ours | table |
| Our plugin refused by the loader | false | Ours | table |

Both DLLs, with a person and two agents, 2026-12-31:

| Game | `Local game hooks on` in `Lua.log` | Denouncements | Rounds |
| --- | --- | --- | --- |
| Local, new | true | 1 to AI 3, 2 to 1, and 2 to you, 32 ms each | Turns 1 to 6 |
| Local, loaded | true | Not sent | Not played |
| Hosted | No line | 1 to AI 3, 2 to 1, and 2 to you, not timed. 2 to AI 3 in 43 ms, and 1 to you in 40 ms | Turns 1 to 4 |
| Ordinary | No line | Not sent | Not played |
| Local, one wrong hash | false | As in the new local game, 32 ms each | Not played |

The new local game stopped once, on turn 2, and not because of a DLL. The test ended the agents' turns on turn 1, before their seats were human, so core still held those end turns and skipped the next ones. With the old ones cleared, the rounds went on.

Date checked: running game on Windows and the game files on 2026-12-23, both DLLs in a running game on 2026-12-31, and the table with no plugin on in a running game on 2026-12-31.
