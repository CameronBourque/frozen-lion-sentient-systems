# Slot options

Status: confirmed. A mod's player parameter in the setup logic, with no control on the screen, is confirmed in a running game on Windows. The player-type dropdown is confirmed from game files and the setup database.

Whether a mod can add an option to each player slot on the setup screen with data alone, and whether data can add a choice to a slot's player-type dropdown. See the [setup screen findings](README.md). The step that tested it is in [phase 4's done steps](../../../roadmap/phase-4/done/setup.md#agent-option-test).

## Questions

None open.

## What we know now

- **A player parameter reaches the setup logic.** A front-end `UpdateDatabase` action loaded a `Parameters` row modeled on `PlayerDifficulty`, with `ConfigurationGroup="Player"`, `GroupId="PlayerOptions"`, `Domain="bool"`, and `DefaultValue="0"`.

  After the Play Now calls up to `GameSetup_RefreshParameters()`, `GetPlayerParameters(id).Parameters` held it for each of the six slots, visible, not read-only, with the value `false`. Confirmed, 2026-12-20.
- **The setup logic writes its default.** After the refresh, `PlayerConfigurations[id]:GetValue` in `MainMenu` read `false` for each slot. Confirmed, 2026-12-20.
- **No control on the screen.** **Advanced Setup** showed no control for the player parameter. Each player row has only a civilization pulldown, a leader pulldown, and a remove button. Confirmed, 2026-12-20.
- **Why it has no control.** `Player_UI_CreateParameter` in `<game>\Base\Assets\UI\FrontEnd\PlayerSetupLogic.lua` does nothing. A comment there says the UI makes the leader, team, and difficulty controls itself, and doesn't make them from the parameters. From game files, 2026-12-20.
- **No player-type dropdown in single player.** The player rows of the single-player **Advanced Setup** have no dropdown for human or computer. Confirmed, 2026-12-20.
- **Single player adds computer slots only.** `OnAddAIButton` in `<game>\Base\Assets\UI\FrontEnd\AdvancedSetup.lua`, behind **Add AI Player**, sets a closed slot to `SS_COMPUTER` and calls `SetMajorCiv()`. From game files, 2026-12-20.
- **The dropdown is in the multiplayer staging room.** `PopulateSlotTypePulldown` in `<game>\Base\Assets\UI\FrontEnd\Multiplayer\StagingRoom.lua` fills each slot's player-type dropdown. From game files, 2026-12-20.
- **Its choices are a fixed Lua table.** The choices come from `g_slotTypeData`, a local table in `StagingRoom.lua` with five rows: Open, AI, Closed, Human, and Swap. Each row names a `SlotStatus` value, and Human shows only in hotseat.

  Picking a choice calls `OnSlotType`, which calls `SetSlotStatus` with that value, and `SetMajorCiv()` for Human or AI. From game files, 2026-12-20.
- **No data feeds it.** The setup database's 78 tables, read with `DB.ConfigurationQuery` on `sqlite_master` in `SentientSystemsCore_UI`, hold none for slot types. Confirmed, 2026-12-20.
- **No DLC replaces it.** No file named `StagingRoom.lua` is in `<game>\DLC\`. From game files, 2026-12-20.
- **So data alone can't add a choice.** An **Agent** choice needs a change to `StagingRoom.lua`, through a front-end screen the mod replaces, and shows only in a multiplayer game. A replaced front-end screen runs a mod's Lua, as [front-end/mod-lua.md](../front-end/mod-lua.md) shows.

## Method

1. Make a second test mod with a front-end `UpdateDatabase` action that loads a `Parameters` row like `PlayerDifficulty` in `<game>\Base\Assets\Configuration\Data\SetupParameters.xml`, with `Domain="bool"` and a `ConfigurationId` of its own.
2. Restart the game. If `Modding.GetInstalledMods()` lists the mod as off, call `Modding.EnableMod` with its handle, and restart again.
3. Run the Play Now calls up to `GameSetup_RefreshParameters()`. For each ID in `GameConfiguration.GetParticipatingPlayerIDs()`, print the parameter in `GetPlayerParameters(id).Parameters`, and `PlayerConfigurations[id]:GetValue` for its `ConfigurationId`.
4. Open **Advanced Setup**, and look for a control in each player row.
5. For the player-type dropdown, search the front-end Lua in `<game>\Base\Assets\UI\FrontEnd\` for `SetSlotStatus`, and read where the dropdown's choices come from. Search `<game>\DLC\` for a replacement of that file.
6. List the setup database's tables with `DB.ConfigurationQuery("SELECT name FROM sqlite_master WHERE type = 'table'")`, and look for one that holds slot types.

The game mode test's [method](game-mode.md#method) covers the test mod, the Play Now calls, and the tuner script.

## Results

The player parameter, read in `MainMenu` after the refresh, for each of the six slots:

| Check | Result |
| --- | --- |
| In `GetPlayerParameters(id).Parameters` | Yes: visible, not read-only, `false` |
| `PlayerConfigurations[id]:GetValue` | `false` |
| A control on **Advanced Setup** | None |

The player-type dropdown:

| Check | Result |
| --- | --- |
| In single-player **Advanced Setup** | None |
| Where its choices come from | `g_slotTypeData` in `StagingRoom.lua` |
| A setup database table for slot types | None of 78 |
| A DLC replacement of `StagingRoom.lua` | None |

Date checked: running game on Windows on 2026-12-20, and the game files on 2026-12-20.
