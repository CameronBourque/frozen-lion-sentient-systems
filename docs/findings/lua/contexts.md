# Lua states

Status: open. The `InGame` probe, the core mod's own states, a move requested from the core mod's UI state, and what two mods share are confirmed in a running game on Windows. The rest is partly confirmed from game files.

Civ VI runs Lua in separate states. Gameplay scripts and UI scripts have different APIs. Which states exist, and how the list changes over a session, is in [lua/state-list.md](state-list.md). The Lua dialect is in [lua/dialect.md](dialect.md).

## Questions

1. Besides `ExposedMembers`, can a UI state and a gameplay state share data through `LuaEvents` or properties?
2. Does `ContextPtr:SetUpdate` run a function on each frame once a mod's context is shown with nothing in it? In `SentientSystemsAgents_UI`, which was hidden, it ran 0 times in 4 s on 2026-12-29. The agent players mod needs it for [an end turn that fires no event](../../roadmap/phase-4/agent-turn-ends.md#tasks).

## What we know now

### Two script types

| Script type | How a mod adds it | Example in the game files | Status |
| --- | --- | --- | --- |
| Gameplay script | `<AddGameplayScripts>` in `.modinfo` | `DLC/AlexanderScenario/AlexanderScenario.modinfo`, line 59 | Confirmed |
| UI script | `<AddUserInterfaces>` in `.modinfo`, with `<Context>InGame</Context>`. The action lists only the XML file, and the game loads the Lua file with the same name | `Base/Assets/UI/*.lua`, each with a matching `.xml` | Confirmed with the core mod on Windows, 2026-10-22 |

### Turn events differ by script type

| Event | Used in | Example | Status |
| --- | --- | --- | --- |
| `GameEvents.PlayerTurnStarted` | Gameplay scripts | `DLC/AlexanderScenario/Scripts/AlexanderScenario.lua`, line 247. The Poland, Vikings, and Indonesia–Khmer scenarios use it too | Confirmed |
| `Events.PlayerTurnActivated` | UI scripts | `Base/Assets/UI/Automation/Automation_ObserverCamera.lua`, line 560 | Confirmed |
| `Events.LocalPlayerTurnBegin` | UI scripts | `Base/Assets/UI/ActionPanel.lua`, line 1334 | Confirmed |

The base game UI uses `Events.*`, and scenario gameplay scripts use `GameEvents.*`. In single player on Windows on 2026-10-22, `GameEvents.PlayerTurnStarted` in a gameplay script and `Events.PlayerTurnActivated` in a UI script each fired once when the human's turn started, gameplay first.

The `IsHuman()` filter in each handler kept AI turns out of the print. Neither fired when a save loaded. The first signal came when the player ended a turn and the next one started.

In hotseat, a load does start the first human's turn: `Events.PlayerTurnActivated` fired for player 0 right after the pass screen, with no turn ended first.

Turns run one player at a time. An unfiltered print with the time, from `Events.PlayerTurnActivated` and `Events.PlayerTurnDeactivated`, showed this order each round. The humans went first, and each turn ended before the next started. Then every other player went in ID order, ending with 62 and 63.

In `InGame`, `PlayerConfigurations[id]:GetCivilizationTypeName()` returned `CIVILIZATION_FREE_CITIES` for 62 and `CIVILIZATION_BARBARIAN` for 63. In these games, which were a few turns from a fresh start, each of those turns started and ended within a second, and all of them together took 2 to 3 s.

AI turns get slower as a game goes on, because the AI has more to do. `IsTurnActive()` was true for each player inside its own activation event. Confirmed in single player and in hotseat on Windows on 2026-10-22, with about 30 players.

### Where actions can come from

The UI moves units with `UnitManager.RequestOperation` and ends turns with `UI.RequestAction`. See [game-api.md](../game-api.md). These are request functions. The engine checks each action and applies it only if it is legal. The design requires this path. See [design/core/mod/actions/README.md](../../design/core/mod/actions/README.md).

The core mod's own UI state has `UnitManager.RequestOperation` and `UI.RequestAction`. See [the core mod's states](#the-core-mods-states). A move requested there takes effect.

The bridge sent `RequestOperation` to `SentientSystemsCore_UI`, the unit moved one tile on the map, and `GameCore_Tuner` read its new position 1 s later. Confirmed in single player on Windows on 2026-10-23. The calls are in [game-api.md](../actions/move-unit.md#moving-a-unit).

The game's Lua files never call `UnitManager.MoveUnit`, so don't rely on it. Checked on 2026-10-16. Gameplay scenario scripts do use `UnitManager.InitUnit` and `UnitManager.PlaceUnit`, for example in `DLC/VikingsScenario/Scripts/VikingScenario.lua`.

### State names from other projects

Two community projects name the states they use. Both states appear in the [Windows state list](state-list.md#lua-state-list). Their uses are unconfirmed on Windows. See [tuner/protocol.md](../tuner/protocol.md#what-we-know-now) for the projects.

| State | Use | Source |
| --- | --- | --- |
| `GameCore_Tuner` | Read-only gameplay state. civ6-logger uses it for almost all reads | [civ6-logger ARCHITECTURE.md](https://github.com/PatrickJYKang/civ6-logger/blob/c21795250050447c89d42858afdf3decbac49bd8/docs/ARCHITECTURE.md), "Two ports, and which Lua state to use" |
| `InGame` | UI state. civ6-logger uses it for getters that `GameCore_Tuner` lacks, such as the current government. civ6-mcp sends its commands to it | civ6-logger, same section. [civ6-mcp README](https://github.com/lmwilki/civ6-mcp/tree/dd2019056371b92ea4854e879ddf05a8cad95e8a), "How it works" |

civ6-mcp sends commands to `InGame`, which matches the assumption that the action API runs in a UI state.

### The core mod's states

- **State names.** Each script gets its own state, named after its file. The UI script `SentientSystemsCore_UI.lua` runs in `SentientSystemsCore_UI`, and `ContextPtr:GetID()` returns that name.

  A gameplay script `SentientSystemsCore_Gameplay.lua` ran in `SentientSystemsCore_Gameplay`. The tuner list and `Lua.log` both use these names. Confirmed.
- **Globals.** Two files in one `AddGameplayScripts` action don't share globals. A global set in the first read as `nil` in the second. Confirmed.
- **Shared functions.** A UI state can call a function that a gameplay state put in `ExposedMembers`, and the other way around. Confirmed on Windows on 2026-12-22. See [agent-reads.md](../tuner/agent-reads.md#visibility).
- **Shared files.** A file listed in `ImportFiles` loads into a state with `include("SentientSystemsCore_Tag")`, the file name without its extension. It worked in a gameplay state and in a UI state.

  `include` finds a file by name among the imported files of every enabled mod, so a generic name such as `Version` can load another mod's file. Confirmed.
- **Calls from the tuner.** The tuner can call the mod's global functions, such as `SentientSystems_Print` and `SentientSystems_GetVersion`, in the mod's gameplay and UI states. Confirmed.
- **Request functions.** In `SentientSystemsCore_UI`, `type(UnitManager.RequestOperation)` and `type(UI.RequestAction)` are both `function`. Confirmed.
- **`include` result.** `include(name)` returns a list of the full paths of the files it loaded, such as `C:\Users\<name>\...\Mods\SentientSystemsCore\Scripts\SentientSystemsCore_Json.lua`. For a name that the game doesn't know, it returns an empty list and raises no error. Confirmed.
- **New files.** The game reads each mod's `ImportFiles` list when it starts. After `Scripts/SentientSystemsCore_State.lua` was added to `ImportFiles`, `include` found no file through two save loads.

  After a restart, it found the file. `Modding.log` names only the component, `SentientSystemsCore_SharedScripts (ImportFiles)`, on each load. Confirmed.
- **Changed files.** An `include` sent from the tuner reads the file from disk again.

  After `Scripts/SentientSystemsCore_State.lua` changed, `SentientSystems_GetState` kept the old code until `SentientSystems_Include("SentientSystemsCore_State")` ran in `SentientSystemsCore_UI`, and then returned the new fields with no save load.

  It works only for a file that the game already knows. Confirmed.

The first five items were checked on Windows on 2026-10-22, and the last three on 2026-10-24.

### What two mods share

These facts are about the UI scripts of the core mod and the agent players mod, `SentientSystemsCore_UI` and `SentientSystemsAgents_UI`. Confirmed on Windows on 2026-12-27.

- **Values, tables, and functions cross both ways.** Each state read a string and a list that the other put in `ExposedMembers`, and called the other's function. The function ran in the state that made it.
- **They're set before the first turn event of a new game.** Each script saw the other's values from `Events.LoadGameViewStateDone` on, before `LocalPlayerTurnBegin` and `PlayerTurnActivated`. The script that loads first sees nothing from the other mod while it loads.
- **They're set when a load ends.** Each script saw the other's new values at `LoadGameViewStateDone` and `LoadScreenClose`. No turn event had fired by then.
- **`ExposedMembers` outlives the game that set it.** The old values were still there when the scripts loaded again after an in-game load, an exit to the main menu, and a new game. A restart of the program cleared them.
- **A mod's values stay after the mod is turned off.** With the agent players mod turned off in the main menu, a new game's core script still read its old list. A call to its old function raised `attempt to index a nil value`, and the game went on.
- **`LoadOrder` sets which script loads first.** With none, core's script loaded first each time. With a `LoadOrder` of 100 in the `<Properties>` of core's `AddUserInterfaces`, it loaded after the other mod's.
- **A changed `LoadOrder` needs a restart.** After the change, a new game kept the old order until the program restarted.
- **`Modding.GetModProperty` reads a property of our own.** `CoreRange` in `<Properties>` came back as `core >=0.93 <1`, from the escaped text in the `.modinfo`.

## Method

1. Connect FireTuner to a running game.
2. Run the same probe in each relevant state:

   ```lua
   print(type(UnitManager.RequestOperation), type(UI), type(UI and UI.RequestAction), type(Game.GetLocalPlayer))
   ```

3. Load the core mod and check which new states appear.
4. For what two mods share, add a temporary probe to the end of each mod's UI script:
	1. Print what `ExposedMembers` already holds.
	2. Set a string with a new ID, a list, and a function that returns `ContextPtr:GetID()`.
	3. At each of the events above, print the other mod's values and the result of its function.
5. Start a new game, save it, and load it from the game and from the main menu. Read the lines in `Lua.log`.
6. Turn the agent players mod off in the main menu, start a new game, and read the lines again.
7. Give core's `AddUserInterfaces` a `LoadOrder` of 100, restart the game, and repeat the new game and the load.

## Results

### Sharing by game start

| Start | First script to load | Old values at load | Both ways at `LoadScreenClose` |
| --- | --- | --- | --- |
| New game after a restart | Core | None | Yes |
| Load from the game | Core | Yes | Yes |
| Load from the main menu | Core | Yes | Yes |
| New game from the main menu | Core | Yes | Yes |
| New game, agent players mod off | Core | Yes | Only the old values |
| New game after a restart, core's `LoadOrder` 100 | Agent players mod | None | Yes |
| Load from the game, core's `LoadOrder` 100 | Agent players mod | Yes | Yes |

Each row is one run.

### API probe by state

| State | `RequestOperation` | `UI` | `UI.RequestAction` | `Game.GetLocalPlayer` |
| --- | --- | --- | --- | --- |
| `InGame` | `function` | `table` | `function` | `function` |
| `SentientSystemsCore_UI` | `function` | Not checked | `function` | Not checked |

Date checked: game files on 2026-10-16. Running game on Windows: 2026-10-22, the move from the core mod's UI state on 2026-10-23, and what two mods share on 2026-12-27.
