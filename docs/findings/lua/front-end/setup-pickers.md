# Setup pickers

Status: confirmed. Opening the game's picker windows from the mod's lobby is confirmed in a running game on Windows.

How a setup screen opens the game's windows for city-states, natural wonders, and leader pools, and gets the picks back. See the [front-end findings](README.md).

## Questions

None open.

## What we know now

- **The windows.** Each is a `LuaContext` that a setup screen adds to its own XML, such as `<LuaContext FileName="CityStatePicker" ID="CityStatePicker" Hidden="1"/>`. `HostGame.xml` and `AdvancedSetup.xml` have one of each. They load from a mod's context too. Confirmed, 2026-12-28.

  | Window | Settings |
  | --- | --- |
  | `CityStatePicker` | `CityStates` |
  | `LeaderPicker` | `LeaderPool1`, `LeaderPool2` |
  | `MultiSelectWindow` | `NaturalWonders`, and any other parameter with `Array="1"` |

- **Opening one.** The screen calls `LuaEvents.<window>_Initialize(parameter, g_GameParameters)`, then shows its own copy with `SetHide(false)`. `MultiSelectWindow` ignores the second value. From game files, confirmed in a running game, 2026-12-28.
- **Getting the picks.** **OK** sends `LuaEvents.<window>_SetParameterValues(id, values)`, where `values` holds each pick's `Value`. The screen writes the matching rows of `parameter.Values` with `SetParameterValue`.

  **Back** and Esc in `CityStatePicker` send `CityStatePicker_SetParameterValue(id, count)`, which puts back the city-state count. The picker's slider changes it at once. From game files, confirmed in a running game, 2026-12-28.
- **Every screen gets the events.** `LuaEvents` are shared by all Lua states. The handlers of a closed screen do nothing, because `HideGameSetup()` sets that screen's `g_GameParameters` to nil. From game files, 2026-12-28.
- **The settings hold what you leave out.** All four have `UxHint="InvertSelection"`, so an empty list means everything. From game files, confirmed in a running game, 2026-12-28.
- **Random leaders.** The values of a leader pool include `RANDOM`, `RANDOM_POOL1`, and `RANDOM_POOL2`, which a pool can't hold. `LeaderPicker.lua` removes them from the list. From game files, 2026-12-28.
- **The drawn button is not shared.** `GameSetupLogic.lua` draws an `Array` parameter as a locked dropdown. `HostGame.lua` and `AdvancedSetup.lua` each have their own code for the button. From game files, 2026-12-28.
- **Too few city-states.** The city-state picker locks **OK** when fewer are picked than the count. The count can still go up afterwards, so `HostGame.lua` asks before it hosts. From game files, 2026-12-28.
- **An empty game name.** After you clear the **Game Name** box, `GameConfiguration.GetValue("GAME_NAME")` returns the number 0, not an empty string. Confirmed, 2026-12-28.

- **A list from another mod.** A test mod added a checkbox and an `Array` parameter with three `DomainValues` rows. Both showed in the lobby, and the list opened in `MultiSelectWindow`. Confirmed, 2026-12-28.

## Method

1. Open the lobby, pick city-states, natural wonders, and a leader pool, and start the game.
2. In `InGame`, print each minor player's `GetCivilizationTypeName()`, the natural wonders on the map, and `LEADER_POOL_1`. Use a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Delete the script after the check.

## Results

One hosted game on a small map, 2026-12-28:

| Setting | Picked in the lobby | In `InGame` on turn 1 |
| --- | --- | --- |
| City-states | 9, with a count of 11 | The same 9 |
| Natural wonders | Chocolate Hills and Crater Lake | The same 2 |
| Leader pool 1 | All but Abraham Lincoln | `LEADER_POOL_1` held `LEADER_ABRAHAM_LINCOLN` |

Another hosted game, with the test mod on, 2026-12-28:

| Setting | Picked in the lobby | In `InGame` on turn 1 |
| --- | --- | --- |
| The test mod's checkbox | On | `true` |
| The test mod's list | The first and third choices | The same 2 |

Date checked: running game on Windows and the game files on 2026-12-28.
