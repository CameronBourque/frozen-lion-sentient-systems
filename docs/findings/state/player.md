# Game player overview

Status: open. The `player` section of `SentientSystems_GetState`, what the top bar shows about the player as a whole, is confirmed in a running game with Gathering Storm, with the file sent through the tuner. It matches the top bar.

The calls the player section of the state uses, as the top bar shows them. The Reports tabs are in [state/reports/](reports/README.md), and the Era Progress panel in [state/eras.md](eras.md). See [design/core/mod/state.md](../../design/core/mod/state.md).

## Questions

1. Does the top bar show the same numbers without Gathering Storm, and with a `CAPABILITY_` turned off?

## What we know now

### Top bar

`TopPanel.lua` draws the bar. The Rise and Fall file, `TopPanel_Expansion1.lua`, only changes the bar's background for a golden or dark age, and the Gathering Storm file, `TopPanel_Expansion2.lua`, adds the favor button and the strategic stockpiles. Confirmed in files.

- **Per turn numbers.** The bar writes every number per turn through `FormatValuePerTurn` in `TopPanel.lua`, in the number format `{1: number +#,###.#;-#,###.#}`. Science, culture, faith, gold, and favor use it. Confirmed in files on 2026-11-07.

  The format rounds down to a tenth. Culture of 37.265625 showed as +37.2, faith of 13.19921875 as +13.1, and gold of 82.79296875 less 71 as +11.7. Confirmed on Windows on 2026-11-28.
- **Science and culture.** `RefreshYields` shows `GetTechs():GetScienceYield()` and `GetCulture():GetCultureYield()` per turn.

  They were 123.50390625 and 216.62109375, and the bar showed +123.5 and +216.6. Confirmed in files and on Windows on 2026-10-29.
- **Faith.** `GetReligion():GetFaithBalance()` in the format `#,###.#`, and `GetFaithYield()` per turn. They were 2357.01 and 109, and the bar showed 2,357 and +109. Confirmed in files and on Windows on 2026-10-29.
- **Gold.** The balance is `GetTreasury():GetGoldBalance()` rounded down, and the income per turn is `GetGoldYield()` less `GetTotalMaintenance()`, so the upkeep is already taken off.

  They were 9610.84 and 475.08 less 210, and the bar showed 9,610 and +265. Confirmed in files and on Windows on 2026-10-29.
- **Tourism.** `GetStats():GetTourism()` rounded to a tenth. The bar hides it at 0, as a turn 1 game showed, but the state always has it. It was 92 in a late save and 0 on turn 1. Confirmed in files and on Windows on 2026-10-29.
- **Trade routes.** `RefreshTrade` shows `GetTrade():GetNumOutgoingRoutes()` over `GetOutgoingRouteCapacity()`, and hides the button when the capacity is 0. They were 17 and 20. Confirmed in files and on Windows on 2026-10-29.
- **Favor.** With Gathering Storm only, the override of `RefreshYields` shows `GetFavor()` and `GetFavorPerTurn()`, which a player has only with that expansion. They were 335 and +3. Confirmed in files and on Windows on 2026-10-29.
- **Envoys.** The bar's envoy counter reads `GetInfluence()`, which the `envoys` section holds, so the player section leaves it out. Confirmed in files.
- **Capabilities.** The bar skips a yield when its `CAPABILITY_` is off, such as `CAPABILITY_SCIENCE`. The state doesn't check them, so a game that turns one off still gets the key. Confirmed in files.

## Method

1. To read the player section before the `.modinfo` loads `SentientSystemsCore_StatePlayer.lua`, send the file with its comment lines removed, then `print(SentientSystems_EncodeJson(SentientSystems_GetPlayerState(Players[0])))`, as in [choices/production.md](../choices/production.md#method), step 4.
2. Compare each value with the top bar.

## Results

A single-player game with Gathering Storm, in `SentientSystemsCore_UI`:

| Check | Result |
| --- | --- |
| The player section against the top bar | Science 123.5, culture 216.6, faith 2,357 and 109, gold 9,610 and 265, tourism 92, trade routes 17 of 20, favor 335 and 3. All matched the bar 
| The player section on turn 1 of a new game | Science 0, culture 0, faith 0 and 0, gold 5 and 0, favor 0 and 0, tourism 0, and no trade routes. The bar showed the same, with the favor button showing 0 and 0, no tourism, and the envoy counter at 0 |
| The per turn numbers against the top bar, on a turn 30 save | The state rounded to the nearest tenth and showed culture 37.3, faith 13.2, and gold +11.8, one tenth over the bar. Rounded down, they matched it, and so did science 30.4 and favor -2 |

Date checked: game files and a running game on Windows on 2026-10-29, the per turn format in game files on 2026-11-07, and the rounding on Windows on 2026-11-28.
