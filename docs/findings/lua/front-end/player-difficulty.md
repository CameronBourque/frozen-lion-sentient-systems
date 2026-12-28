# Player difficulty

Status: confirmed. A difficulty for each player in a hosted game is confirmed in a running game on Windows.

How a setup screen gives each player a difficulty of its own, and what it changes in the game. See the [front-end findings](README.md).

## Questions

None open.

## What we know now

- **The shared dropdown.** `SetupHandicapPulldown(playerId, pulldown)` in `PlayerSetupLogic.lua` fills a plain dropdown with the levels of `PlayerDifficulty`. Like the [leader dropdown](setup-leaders.md#what-we-know-now), it belongs to the player's setup parameters, so call it again after each `RebuildPlayerParameters()`.

  The same rules lock it before the host. From game files, confirmed in a running game, 2026-12-28.
- **Who gets one.** `StagingRoom.lua` shows it for every active player, people too. From game files, 2026-12-28.
- **Back to the default.** Set `HANDICAP_TYPE_ID` to `nil`, and then call `GameSetup_RefreshParameters()`. The setup scripts write the default of `PlayerDifficulty`, which is Prince. Confirmed, 2026-12-28.
- **Each AI gets its own bonuses.** In one hosted game, a higher difficulty gave an AI more yields and more units on turn 1. The human players and the other AIs kept what their own difficulty gives. Confirmed, 2026-12-28.
- **Prince gives the native AI a bonus.** The `HIGH_DIFFICULTY_*` modifiers in `Leaders.xml` need an AI player at `DIFFICULTY_PRINCE` or above. A city of a Prince AI had 20% more production and 8% more science. From game files, confirmed in a running game, 2026-12-28.

  Each level above it adds the same again. A Settler AI had none of these modifiers active.
- **Units at the start.** `MajorStartingUnits` in `Eras.xml` gives an AI extra warriors and a builder from King, and extra settlers from Emperor. From game files, 2026-12-28.
- **People get other effects.** An agent counts as a person here, because its seat is human. All of these are from game files, 2026-12-28:

  | Difficulty | What a human player gets |
  | --- | --- |
  | Below Prince | For each level, 1 more combat strength and 15% more unit experience. Also a higher loyalty value for `MARTIAL_LAW`, by 7 |
  | Prince | Nothing |
  | Above Prince | For each level, 5 less gold from a barbarian camp. Below Prince it is 5 more |
  | Emperor and above | A lower loyalty value for `MARTIAL_LAW`, by 3 |

  In a running game, the combat and experience modifiers were active for a Settler human, and not for a Deity agent. Confirmed, 2026-12-28.
- **A high difficulty gives people no units or yields.** The rows of `MajorStartingUnits` with a `MinDifficulty` have `AiOnly="true"`, and a Deity agent started with one settler and one warrior. From game files, confirmed in a running game, 2026-12-28.

## Method

1. Open the lobby. Set seat 2 to Deity and then to **Agent**. Set seats 3 to 5 to Deity, Settler, and Emperor, and leave seat 6 on Prince. Start the game.
2. In `InGame` on turn 1, print each major player's `GetHandicapTypeID()` and units, and `GetYieldToolTip` for each AI city.
3. For each modifier of `GameEffects.GetModifiers()` with `_DIFFICULTY_` in its ID, print its owner and `GetModifierActive`.

4. Start another game with yourself on Settler and an agent on Deity, and print the same.

Use a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Delete the script after the check.

## Results

The first hosted game on a small map, turn 1, 2026-12-28. An early version of the lobby put seat 2 back on Prince when it became an agent:

| Seat | Player | Difficulty | Warriors | Builders | Production | Science |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Human | Prince | 1 | 0 | No city yet | No city yet |
| 2 | Agent, Deity before | Prince | 1 | 0 | No city yet | No city yet |
| 3 | AI | Deity | 5 | 1 | +100% | +40% |
| 4 | AI | Settler | 1 | 0 | No city yet | No city yet |
| 5 | AI | Emperor | 3 | 1 | +60% | +24% |
| 6 | AI | Prince | 1 | 0 | +20% | +8% |

The second game, turn 1, 2026-12-28:

| Seat | Player | Difficulty | Warriors | `LOW_DIFFICULTY_COMBAT_SCALING` | `HIGH_DIFFICULTY_COMBAT_SCALING` |
| --- | --- | --- | --- | --- | --- |
| 1 | Human | Settler | 1 | Active | Not active |
| 2 | Agent | Deity | 1 | Not active | Not active |
| 3 to 6 | AI | Prince | 1 | Not active | Active |

Date checked: running game on Windows and the game files on 2026-12-28.
