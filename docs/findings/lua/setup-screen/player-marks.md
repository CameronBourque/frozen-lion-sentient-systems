# Player marks

Status: confirmed. A player property, a player configuration value, and a modifier are confirmed in a running game on Windows, before and after a reload. So is a configuration value written in `MainMenu` before the host.

How the mod can mark one player as an agent, so that `SentientSystemsCore_UI` reads the mark for that player and the mark survives a save and reload. See the [setup screen findings](README.md). The step that tested it is in [phase 4's done steps](../../../roadmap/phase-4/done/setup.md#agent-option-test).

## Questions

None open.

## What we know now

- **A player property.** `Players[id]:SetProperty(key, 1)` in `GameCore_Tuner` set the value. `Players[id]:GetProperty(key)` read it as the number `1` in `GameCore_Tuner` and in `SentientSystemsCore_UI`, and as `nil` for player 0. Confirmed, 2026-12-20.
- **UI Lua can't write a property.** `Players[id].SetProperty` is `nil` in `SentientSystemsCore_UI`, so the call failed with `function expected instead of nil`. UI Lua has `GetProperty` only. Confirmed, 2026-12-20.
- **A player configuration value.** `PlayerConfigurations[id]:SetValue(key, true)` in `SentientSystemsCore_UI` set the value. `GetValue(key)` there read it as the boolean `true`, and as `nil` for player 0. Confirmed, 2026-12-20.
- **Gameplay Lua can't read a configuration value.** In `GameCore_Tuner`, `PlayerConfigurations[id]` is a table with `GetLeaderTypeName` but no `GetValue` or `SetValue`. Confirmed, 2026-12-20.
- **Both survive a reload.** After a save, an exit to the main menu, and `GameConfiguration.SetToDefaults()`, `PlayerConfigurations[1]:GetValue(key)` in `MainMenu` read `nil`.

  After `Network.LoadGame` of the save, both states read the property as `1` again, and `SentientSystemsCore_UI` read the configuration value as `true`. Player 0 read `nil` for both. Confirmed, one reload, 2026-12-20.
- **A modifier.** A gameplay `UpdateDatabase` action added a `Modifiers` row of type `MODIFIER_PLAYER_UNITS_ADJUST_MOVEMENT`, with an `Amount` of 0, so it has no effect. `Players[1]:AttachModifierByID(id)` in `GameCore_Tuner` returned the instance, `398`. Confirmed, 2026-12-20.
- **UI Lua reads the modifier.** `GameEffects` has the same functions in `GameCore_Tuner` and `SentientSystemsCore_UI`. In both, `GetModifiers()` listed the instance, and `GetModifierDefinition(instance).Id` gave the row's ID.

  `GetObjectsPlayerId(GetModifierOwner(instance))` gave player 1, and `GetModifierActive(instance)` read `true`. Confirmed, 2026-12-20.
- **The modifier survives a reload.** After the same save and reload, both states found instance `398` on player 1, active. Confirmed, one reload, 2026-12-20.
- **A mark written before the host.** With a player parameter for `SENTIENT_SYSTEMS_AGENT` loaded, the `smoke` preset's setup wrote `false` for each slot.

  `PlayerConfigurations[1]:SetValue` in `MainMenu`, after the setup and before `Network.HostGame`, set player 1's value to `true`. Confirmed, 2026-12-20.
- **No player parameter needed.** With no parameter loaded, the same `SetValue` after the `mvp-gate` setup marked players 1 and 2. In `MainMenu`, `GetValue` returned no value at all for an unmarked slot, not `nil`. In game, the marks read `true`. See [slots.md](../slots.md#what-we-know-now). Confirmed, 2026-12-21.
- **The game reads it.** In `SentientSystemsCore_UI` on turn 1, `GetValue` read `true` for player 1, the computer player, and `false` for player 0, the human player. Players 62 and 63 read `nil`. Confirmed, 2026-12-20.
- **It survives a reload.** After the same save and reload, the values read the same. Confirmed, one reload, 2026-12-20.
- **The setup screen can't set it.** **Advanced Setup** shows no control for a player parameter, so a mark set before the host comes from the tuner or from a screen of the mod's own. See [slot-options.md](slot-options.md). Confirmed, 2026-12-20.

## Method

1. Start a single-player game with one computer civ, such as the `smoke` preset with `npm run preset -- smoke` from `packages/core/bridge`.
2. Run Lua through a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Pick the first major player in `PlayerManager.GetAliveMajorIDs()` whose `IsHuman()` is false.
3. In `GameCore_Tuner` and in `SentientSystemsCore_UI`, call `Players[id]:SetProperty` and `PlayerConfigurations[id]:SetValue` inside `pcall`, with a key of each state's own.
4. In both states, print each key's value and type for that player and for player 0.
5. For the modifier, add a gameplay `UpdateDatabase` action with a `Modifiers` row that has no effect, and restart the game. In `GameCore_Tuner`, call `Players[id]:AttachModifierByID`.

   In both states, find the instance in `GameEffects.GetModifiers()` by `GetModifierDefinition(instance).Id`, and print its owner's player ID.
6. For the mark written before the host, load a player parameter as in [slot-options.md](slot-options.md#method). At the main menu, run the `smoke` preset's setup through the bridge's `GameMenu`.

   Then call `PlayerConfigurations[id]:SetValue` in `MainMenu` for one computer slot, and host. Print `GetValue` for each participating player in `SentientSystemsCore_UI`.
7. Save and reload as in [game-mode.md](game-mode.md#method), step 9. Print the values again in both states.
8. Delete the save, the script, and the test mod.

## Results

Read for the computer player, player 1, in a game with two civs on turn 1:

| Mark | Written in | Read in `GameCore_Tuner` | Read in `SentientSystemsCore_UI` | After the reload |
| --- | --- | --- | --- | --- |
| Player property | `GameCore_Tuner` | `1` | `1` | `1` in both |
| Player property | `SentientSystemsCore_UI` | The write failed | The write failed | No value |
| Configuration value | `GameCore_Tuner` | The write failed | `nil` | No value |
| Configuration value | `SentientSystemsCore_UI` | No `GetValue` | `true` | `true` in the UI state |
| Modifier | `GameCore_Tuner` | Instance `398`, player 1 | Instance `398`, player 1 | The same in both |
| Configuration value | `MainMenu`, before the host | No `GetValue` | `true` | `true` in the UI state |

The reloaded game answered in `SentientSystemsCore_UI` 21 s after the load call. The modifier and the mark written before the host ran in a second game of the same preset, which answered 24 s after the load call.

Date checked: running game on Windows on 2026-12-20.
