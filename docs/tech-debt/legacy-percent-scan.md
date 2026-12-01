# Legacy bonus scan

The governments choice scans the whole `ModifierArguments` table for each government on every `get_choices`, though the game data never changes during a game.

This debt blocks no phase or step. Pick it up if `get_choices` is slow in the smoke test. The time isn't measured yet.

## Now

- `GetLegacyPercent` in `packages/core/mod/Scripts/Choices/SentientSystemsCore_ChoicesGovernment.lua` loops over `GameInfo.GovernmentModifiers()`, and for each modifier of the government it loops over every row of `GameInfo.ModifierArguments()`.
- `SentientSystems_GetGovernmentOptions` calls it for each government that has a bonus, on each `SentientSystems_GetChoices`, when `CAPABILITY_GOVERNMENTS_LEGACY_BONUSES` is on.
- `ModifierArguments` holds the arguments of every modifier in the game, which is thousands of rows. The game data loads once and doesn't change while a game runs.
- [choices.md](../design/core/mod/choices.md) describes the choices.

## Proposal

Compute the legacy percent of every government once per Lua state, the first time the choice needs it, and keep it in a local table, as `SentientSystems_GetCivilopedia` keeps the Civilopedia. Read the table on later calls.

## Questions

- How long does `GetLegacyPercent` take on each `get_choices`? Time `SentientSystems_GetChoices` with and without it in a game with Rise and Fall or Gathering Storm.
- Do other choices scan large tables on every call, such as `Boost` in `SentientSystemsCore_ChoicesResearch.lua` over `GameInfo.Boosts()`? One timing pass can cover them all.

## Done when

`get_choices` reads the legacy percents from a table built once per Lua state, its output is unchanged, and the Lua tests pass.
