# Slot options

Status: open. A mod's player parameter in the setup logic, with no control on the screen, is confirmed in a running game on Windows.

Whether a mod can add an option to each player slot on the setup screen with data alone, and whether data can add a choice to a slot's player-type dropdown. See the [setup screen findings](README.md). The step that tests it is the [Agent option test](../../../roadmap/phase-4/agent-option-test.md).

## Questions

1. Can data alone add a choice to a slot's player-type dropdown? The single-player **Advanced Setup** shows no such dropdown.

## What we know now

- **A player parameter reaches the setup logic.** A front-end `UpdateDatabase` action loaded a `Parameters` row modeled on `PlayerDifficulty`, with `ConfigurationGroup="Player"`, `GroupId="PlayerOptions"`, `Domain="bool"`, and `DefaultValue="0"`.

  After the Play Now calls up to `GameSetup_RefreshParameters()`, `GetPlayerParameters(id).Parameters` held it for each of the six slots, visible, not read-only, with the value `false`. Confirmed, 2026-12-20.
- **The setup logic writes its default.** After the refresh, `PlayerConfigurations[id]:GetValue` in `MainMenu` read `false` for each slot. Confirmed, 2026-12-20.
- **No control on the screen.** **Advanced Setup** showed no control for the player parameter. Each player row has only a civilization pulldown, a leader pulldown, and a remove button. Confirmed, 2026-12-20.
- **Why it has no control.** `Player_UI_CreateParameter` in `<game>\Base\Assets\UI\FrontEnd\PlayerSetupLogic.lua` does nothing. A comment there says the UI makes the leader, team, and difficulty controls itself, and doesn't make them from the parameters. From game files, 2026-12-20.
- **No player-type dropdown in single player.** The player rows of the single-player **Advanced Setup** have no dropdown for human or computer. Confirmed, 2026-12-20.

## Method

1. Make a second test mod with a front-end `UpdateDatabase` action that loads a `Parameters` row like `PlayerDifficulty` in `<game>\Base\Assets\Configuration\Data\SetupParameters.xml`, with `Domain="bool"` and a `ConfigurationId` of its own.
2. Restart the game. If `Modding.GetInstalledMods()` lists the mod as off, call `Modding.EnableMod` with its handle, and restart again.
3. Run the Play Now calls up to `GameSetup_RefreshParameters()`. For each ID in `GameConfiguration.GetParticipatingPlayerIDs()`, print the parameter in `GetPlayerParameters(id).Parameters`, and `PlayerConfigurations[id]:GetValue` for its `ConfigurationId`.
4. Open **Advanced Setup**, and look for a control in each player row.

The game mode test's [method](game-mode.md#method) covers the test mod, the Play Now calls, and the tuner script.

## Results

The player parameter, read in `MainMenu` after the refresh, for each of the six slots:

| Check | Result |
| --- | --- |
| In `GetPlayerParameters(id).Parameters` | Yes: visible, not read-only, `false` |
| `PlayerConfigurations[id]:GetValue` | `false` |
| A control on **Advanced Setup** | None |

Date checked: running game on Windows on 2026-12-20, and the game files on 2026-12-20.
