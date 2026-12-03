# Choices time

`get_choices` took 301 ms at turn 85, against 42 ms for an empty command, and most of that time goes to building the choices.

This debt blocks no phase or step.

## Now

- On 2026-12-02, a temporary probe timed each call 10 times from the bridge and took the middle run. At turn 1, with the base game's rules, an empty command took 33.4 ms and `SentientSystems_GetChoices` took 33.9 ms.
- At turn 85, with Gathering Storm's rules, 13 cities, and 192 units, an empty command took 41.9 ms. `SentientSystems_GetChoices` took 301.3 ms, with 265.0 ms for the fastest run and 400.8 ms for the slowest.
- At turn 85 the choices were 136,070 bytes. `PIECE_BYTES` in `packages/core/mod/Scripts/SentientSystemsCore_Json.lua` is 1,000,000, so `readStash` in `packages/core/bridge/src/stash.ts` reads them in two commands, `SentientSystems_Stash` and one `SentientSystems_PrintPiece`.
- Production was 65,448 bytes of the choices, purchases 30,106, `spyMissions` 13,276, and `tradeRoutes` 10,175. Each other choice was under 6 KB.
- The legacy percent scan in `GetLegacyPercent` costs 0.2 ms and doesn't grow over a game, as the decision in [choices.md](../design/core/mod/choices.md#decisions) records.

## Proposal

Time each choice builder on its own in the turn 85 save, then make the slowest builders faster.

## Questions

- Which choice builders take the time? Production and purchases are 70% of the bytes, but the bytes don't give the time. Time each builder from the bridge with the same save.
- How much of the time is the Lua build, the JSON encoding in `SentientSystems_Stash`, and the parse in the bridge? Time each part.
- Does the time grow with the number of cities? Compare a save with more cities.
- How many times does the agent loop call `get_choices` in a turn? 300 ms is small next to one model call, and it matters more for each extra call.

## Done when

The time of each choice builder at turn 85 is recorded here, and the slowest builders are faster, or a decision in [choices.md](../design/core/mod/choices.md#decisions) says why their time is fine.
