# One CI test job

The `test` job runs the Lua tests and then the TypeScript tests in one job, so the TypeScript tests wait for the Lua tests.

This debt blocks no phase or step. It is one of two CI speed debts. Pick it up if the job is still slow with the `cluacov` hook and with the Lua test loader compiling each mod file once.

## Now

- `npm run coverage` in `package.json` runs `npm run coverage:lua`, then `vitest run --coverage`.
- In the run of 2026-12-03, the Lua tests took 17.5 seconds and the TypeScript tests about 12 seconds, one after the other, in the `test` job of `.github/workflows/ci.yml`. The whole job took 70 seconds.
- The same job installs Lua, LuaRocks, busted, and luacov, which the TypeScript tests don't need.
- The job puts both coverage tables in one job summary and uploads one `coverage-report` artifact. [testing.md](../rules/testing.md) describes them.
- `packages/core/bridge/test/contract.test.ts` reads the fixtures in `packages/core/bridge/test/lua-fixtures/`, which the Lua tests write through `Record` in `packages/core/mod/Test/Game.lua`. So the TypeScript tests need the Lua tests to run first.

## Proposal

Split the `test` job into `test-lua`, which runs `npm run coverage:lua`, and `test-ts`, which runs `vitest run --coverage`. Each job writes its own summary and uploads its own artifact.

Because of the contract test, either `test-ts` waits for `test-lua` and downloads the fixtures as an artifact, which saves little time, or `contract.test.ts` moves into `test-lua` and the rest of `test-ts` runs at once. Only the second saves time, about 12 seconds.

## Questions

- Does `contract.test.ts` run in the Lua job after busted, with vitest installed there, or wait in its own small job?
- Does the branch protection on `main` name the `test` job? Its required checks change with the job names.

## Done when

The Lua and TypeScript tests run in separate jobs, each reports its coverage, and the required checks on `main` name the new jobs.
