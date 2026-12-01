# Lua coverage hook

luacov counts each line the Lua tests run with a hook written in Lua, which slows the slowest step of CI.

This debt blocks no phase or step. It is one of four CI speed debts, and the cheapest to try.

## Now

- The `test` job in `.github/workflows/ci.yml` takes about 3 minutes. Its `npm run coverage` step takes 100 to 120 seconds, and busted reports 97 seconds for 1,149 Lua tests with coverage on, in the run of 2026-12-01.
- The job installs `busted` and `luacov` with `luarocks install`. `scripts/lua-coverage/src/index.mjs` runs `busted --coverage`, then `luacov`.
- `luacov` calls a debug hook on every line the tests run. Without the `cluacov` rock, that hook is Lua code.
- The `cluacov` rock gives luacov a hook written in C.

## Proposal

Add `luarocks install cluacov` to the install step of the `test` job, and compare the busted time in the next CI run with the 97 seconds above. Add the rock to the local install steps in [testing.md](../rules/testing.md), which list busted and luacov.

## Questions

- Does the installed luacov pick up `cluacov` on its own? The first CI run with the rock answers this.
- Does the coverage total stay at 99.89% with the C hook?

## Done when

The `test` job installs `cluacov`, the Lua coverage total is unchanged, and the change in busted's time is recorded in the pull request.
