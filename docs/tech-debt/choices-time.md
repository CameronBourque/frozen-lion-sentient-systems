# Choices time

`get_choices` took 265 ms to 301 ms at turn 85, and 160 ms of that went to the choice builders, mostly production, trade routes, and purchases.

This debt blocks no phase or step.

## Now

- On 2026-12-02, a temporary probe timed each call 10 times from the bridge and took the middle run. At turn 1, with the base game's rules, an empty command took 33.4 ms and `readChoices` took 33.9 ms.
- At turn 85, with Gathering Storm's rules, 13 cities, and 192 units, an empty command took 41.9 ms. `readChoices` took 301.3 ms, with 265.0 ms for the fastest run and 400.8 ms for the slowest.
- At turn 85 the choices were 136,070 bytes. `PIECE_BYTES` in `packages/core/mod/Scripts/SentientSystemsCore_Json.lua` is 1,000,000, so `readStash` in `packages/core/bridge/src/stash.ts` reads them in two commands, `SentientSystems_Stash` and one `SentientSystems_PrintPiece`.
- Production was 65,448 bytes of the choices, purchases 30,106, `spyMissions` 13,276, and `tradeRoutes` 10,175. Each other choice was under 6 KB.
- A second probe in the same save ran each part 10 times in one command, took the middle of 5 runs, and took away the time of an empty command. One call of each part took:

| Part | ms |
| --- | --- |
| `SentientSystems_GetProductionChoices` | 76.7 |
| `SentientSystems_GetTradeRouteChoices` | 46.1 |
| `SentientSystems_GetPurchaseChoices` | 23.6 |
| `SentientSystems_GetCivicChoices` | 5.3 |
| `SentientSystems_GetSpyMissionChoices` | 2.8 |
| The other 15 builders together | 5.0 |
| All 20 builders | 159.5 |
| `SentientSystems_EncodeJson` on the built choices | 26.3 |
| `SentientSystems_GetChoices`, which builds and encodes | 177.9 |
| `CHOICES.parse` of `JSON.parse` in the bridge | 2.2 |

- In that run `readChoices` took 265.0 ms. The 85 ms above `SentientSystems_GetChoices` is the two tuner commands, their frames, and the transfer of 136,049 characters.
- Trade routes are 7% of the bytes and 29% of the builder time. Production is 6 ms for each of the 13 cities.
- The save had 1 idle trader in a city and 98 cities in the world, 32 of them route destinations. Its 13 cities listed 256 units, 217 districts, 169 wonders, 83 projects, and 66 buildings to produce, and 346 items to buy.
- A third probe in the same save timed the steps inside the three slowest builders the same way, with the same game calls on lists built once. One call of each step took:

| Builder | Step | ms |
| --- | --- | --- |
| Trade routes | Whole builder | 45.0 |
| Trade routes | `UnitManager.CanStartOperation` for each city in the world | 44.7 |
| Trade routes | `GetTradeRoutePath` and `SentientSystems_GetRouteEnd` for the 32 destinations | 1.9 |
| Production | Whole builder | 75.5 |
| Production | Cost, turns, progress, and `CanProduce` with results, for listed units | 11.3 |
| Production | The same for listed districts | 11.2 |
| Production | The same for listed wonders | 9.7 |
| Production | `SentientSystems_GetDistrictTiles` | 7.1 |
| Production | `CanProduce` tests for every unit row | 3.7 |
| Production | Projects | 3.1 |
| Production | The same for listed buildings, and `SentientSystems_GetWonderTiles` | 2.8 each |
| Production | The other steps, together | 0.7 |
| Purchases | Whole builder | 20.5 |
| Purchases | `CityManager.CanStartCommand` tests for every row and both yields | 8.8 |
| Purchases | Cost, `CanAfford`, and `CanStartCommand` with results, for listed items | 2.9 |

- The steps don't time everything. In production, 23 ms of the 75.5 ms is in no step, and in purchases 9 ms of the 20.5 ms.
- A fourth probe timed more of those parts. In production, the corps and army options for 152 units took 8.3 ms, and the failure reasons of 243 blocked items took 4.0 ms. That leaves about 10 ms untimed.
- In purchases, the failure reasons, the corps and army options, and the plots took 1.2 ms together, which leaves about 8 ms untimed.
- For the 1 idle trader, `TradeManager:CanStartRoute` passed the same 32 of the 98 cities as `UnitManager.CanStartOperation`. `GetTradeRoutePath` found a path to 9 more, the trader's own city among them.
- Over all 98 cities, `CanStartRoute` took 43.8 ms and `GetTradeRoutePath` took 88.5 ms, against 44.9 ms for `CanStartOperation`. `CanStartRoute`, then `CanStartOperation` for the 32 it passed, took 43.9 ms.
- A fifth probe sorted the 98 cities for the trader in Ratumacos. `CanStartOperation` took 2.0 ms for the 32 destinations, at 4 to 36 tiles from the origin. It took under 0.2 ms together for the origin, 3 cities of players not met, and 9 of players at war.
- The other 53 cities were of players met and not at war, at 17 to 66 tiles. `CanStartOperation` refused each of them, and took 42.5 ms for them together. Their distances overlap the destinations' distances.
- `TRADE_ROUTE_BASE_RANGE` is 15, `TRADE_ROUTE_LAND_RANGE_REFUEL` is 15, and `TRADE_ROUTE_WATER_RANGE_REFUEL` is 30, as `GameInfo.GlobalParameters` holds them.
- In purchases, 8,268 lookups of `GameInfo.Yields["YIELD_GOLD"]` took no time that the probe could see, and 8,268 params tables built without the lookup took 3.3 ms.
- Production costs about 6 ms for each city, and purchases about 1.6 ms. Trade routes cost about 0.8 ms for each city of a player met and not at war, for each idle trader.
- The bridge never calls `get_choices` on its own. The model calls it through the tool, and `cityID` limits production and purchases to one city. How many times a turn the model calls it isn't measured.
- The legacy percent scan in `GetLegacyPercent` costs 0.2 ms and doesn't grow over a game, as the decision in [choices.md](../design/core/mod/choices.md#decisions) records.

## Proposal

Move the trade route destinations out of `get_choices`, because `get_trade_routes` lists the same ones for the trader's city. Record why production, purchases, and the encoding keep their time.

## Tasks

1. **Trade route destinations.** Have `SentientSystems_GetTradeRouteChoices` in `packages/core/mod/Scripts/Choices/SentientSystemsCore_ChoicesTradeRoutes.lua` list each idle trader in a city with its unit, name, and city, and delete `GetDestinations`.

   Drop `destinations` from `TRADE_ROUTES_CHOICE` in `packages/core/bridge/src/choices/trade-routes.ts`, and point its description at `get_trade_routes`. Update the descriptions of `start_trade_route` and `get_trade_routes`, the Lua tests, and their fixtures.

   Update the trade route lines of [choices.md](../design/core/mod/choices.md) and [cities.md](../design/core/mod/actions/cities.md), the status line of [trade-routes.md](../findings/choices/trade-routes.md), and the `GetDestinations` bullet of [duplicate-file-listing.md](duplicate-file-listing.md). Run `npm run tool-reference`.

   Add a decision to [choices.md](../design/core/mod/choices.md#decisions): the destinations are a call of their own. In the turn 85 save, check that `get_choices` takes about 45 ms less and that `get_trade_routes` lists the same 32 destinations. Commit: `fix(core): leave trade route destinations out of get_choices`.
2. **Close the debt.** Add decisions to [choices.md](../design/core/mod/choices.md#decisions) on why production, purchases, and the encoding keep their time, with the numbers from `## Now`. Delete this file and its row in the [index](README.md). Commit: `docs: close the choices time debt`.

## Done when

`get_choices` lists each idle trader without its destinations, `get_trade_routes` lists the same destinations, the tests pass, and decisions in [choices.md](../design/core/mod/choices.md#decisions) say why production, purchases, and the encoding keep their time.
