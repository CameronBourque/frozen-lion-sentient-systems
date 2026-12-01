# Repeated file listing

Five script entry points repeat the same code to list and read files, and two trade route functions repeat the same player list.

This debt blocks no phase or step. Pick it up with the next new check script.

## Now

- The `src/index.mjs` of five scripts in `scripts/` repeats the same steps: `check-docs`, `lua-comments`, `yml-comments`, `lua-patterns`, and `test-only-exports`.
- Each runs `git ls-files -z --cached --others --exclude-standard`, drops the paths that don't exist, reads the files, prints the lines, and sets `process.exitCode`.
- `vitest.config.js` lists four of these files as coverage exceptions, each with its own reason.
- `npm run lint` in `package.json` runs `eslint` and then four of the scripts, one `node` call each.
- `GetDestinations` and `SentientSystems_GetCityRoutes` in `packages/core/mod/Scripts/Choices/SentientSystemsCore_ChoicesTradeRoutes.lua` each build the same list of players, the player first and then every other player of `Game.GetPlayers()`.
- [code.md](../rules/code.md#lint) describes the lint scripts.

## Proposal

Add one module in `scripts/`, such as `scripts/repo-files/src/repo-files.mjs`. It has a function that lists and reads the repo's files for a list of patterns, and one that prints a check's lines and sets the exit code. Each `index.mjs` then holds only its patterns and its check.

In the Lua, move the player list into one local function that both callers use.

## Questions

- Does the shared module need its own test, or do the checks' tests and the coverage exceptions cover it?
- Do the four lint scripts become one `node` call, or stay separate so a failure names its script?

## Done when

The five entry points share one module for listing and reading files, the two trade route functions share one player list, and `npm run lint` and the tests pass.
