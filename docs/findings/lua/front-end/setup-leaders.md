# Setup leaders

Status: confirmed. Choosing leaders for every seat of the mod's lobby is confirmed in a running game on Windows.

How a setup screen shows a leader dropdown for each player, and why it can't set a human player's leader before the game is hosted. See the [front-end findings](README.md).

## Questions

None open.

## What we know now

- **The shared dropdown.** `SetupLeaderPulldown(playerId, row, "PlayerPullDown", nil, nil, nil, nil, tooltip)` in `PlayerSetupLogic.lua` fills one player's row. `AdvancedSetup.lua` uses it, and `StagingRoom.lua` has a version of its own, `SetupSplitLeaderPulldown`.

  The row needs the controls of `NonLocalPlayerSlotInstance` in `AdvancedSetup.xml`: `PlayerPullDown`, `ColorPullDown`, `CivIcon`, `CivIconBG`, `LeaderIcon`, `ScrollText`, and `WarnIcon`. From game files, confirmed in a running game, 2026-12-28.
- **When to call it.** It adds the dropdown to the player's setup parameters, so call it again after each `RebuildPlayerParameters()`. With `true`, that function makes parameters that never draw. From game files, confirmed in a running game, 2026-12-28.
- **The tooltip.** The last value holds the controls of a `CivToolTip` instance, and four instance managers: `UniqueIconIM`, `HeaderIconIM`, `CivHeaderIconIM`, and `HeaderIM`. `StagingRoom.lua` builds one for all its rows. From game files, confirmed in a running game, 2026-12-28.
- **Two rules lock the seats before the host.** `Network.GetLocalPlayerID()` returns -1 then, so no seat counts as yours.

  `CheckExternalEnabled` in `PlayerSetupLogic.lua` turns the dropdowns off. `SetupParameters:Config_CanWriteParameter` in `SetupParameters.lua` refuses to write a setting of any other player whose slot is human. From game files, 2026-12-28.
- **Replacing the rules.** Both are globals of the screen's own Lua state. With both replaced in the lobby, the leaders of human, agent, and AI seats were written, and stayed through the host and the launch. Confirmed, 2026-12-28.
- **Two seats with one leader.** `GetPlayerParameterError(playerId)` then returns an error, and each seat's color dropdown shows a warning icon. Confirmed, 2026-12-28.
- **Leader pools.** The dropdown offers **Random Leader**, and one for each pool. `GetLeaderRandomPoolID()` returns the seat's pool, one of `LeaderRandomPoolTypes`. Seats in a pool of three leaders got those three. Confirmed, 2026-12-28.

  `ShouldShowLeaderPoolWarning` in `AdvancedSetup.lua` finds a pool with fewer leaders than seats. From game files, 2026-12-28.
- **Another ruleset.** The leader choices follow the ruleset, and a leader that it doesn't have goes back to random. The Black Death scenario left 4 seats with 5 choices each. Confirmed, 2026-12-28.

## Method

1. Open the lobby, set seat 2 to **Agent**, and pick leaders for seats 1 and 2. Set seats 3 to 5 to leader pool 1, with three leaders in it. Start the game.
2. In `InGame`, print each major player's `GetLeaderTypeName()` and `PLAYER_COLOR_ALTERNATE`. Use a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Delete the script after the check.

## Results

One hosted game on a small map, 2026-12-28:

| Seat | Player | Picked in the lobby | In `InGame` on turn 1 |
| --- | --- | --- | --- |
| 1 | Human | Alexander | `LEADER_ALEXANDER` |
| 2 | Agent | Ambiorix, second color | `LEADER_AMBIORIX`, color 1 |
| 3 to 5 | AI | Pool 1, with Abraham Lincoln, Dido, and Gandhi | Those three, one each |
| 6 | AI | Random | `LEADER_LADY_TRIEU` |

Date checked: running game on Windows and the game files on 2026-12-28.
