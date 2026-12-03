# One CI test job

The `test` job runs the Lua tests and then the TypeScript tests in one job, so the TypeScript tests wait for the Lua tests.

This debt blocks no phase or step. It is a CI speed debt.

## Now

- `npm run coverage` in `package.json` runs `npm run coverage:lua`, then `vitest run --coverage`.
- In a run of 2026-12-03 with the Lua build and the rocks cached, the whole `test` job of `.github/workflows/ci.yml` took 58 seconds. The `lint` and `typecheck` jobs took about 33 seconds each, so `test` is the longest job.
- In that run, the job setup, checkout, `setup-node`, and `npm ci` took about 20 seconds, and restoring Lua and the rocks about 2 seconds. busted took 13.4 seconds and vitest 17.9 seconds, one after the other.
- The same job installs Lua, LuaRocks, busted, luacov, and cluacov, which the TypeScript tests don't need.
- The job puts both coverage tables in one job summary and uploads one `coverage-report` artifact. [testing.md](../rules/testing.md) describes them.
- `packages/core/bridge/test/contract.test.ts` reads the fixtures in `packages/core/bridge/test/lua-fixtures/`, which Git ignores.
- The Lua tests write those fixtures through `Record` in `packages/core/mod/Test/Game.lua`. So the contract test needs the Lua tests to run first in the same job, or a fixtures artifact from the Lua job.
- On 2026-12-03, `vitest run --coverage` without the contract test covered 99.72% of statements, 99.12% of branches, 99.28% of functions, and 99.89% of lines. That passes the 98% thresholds in `vitest.config.js`.
- The `main-protection` ruleset requires a check named `test`, with `actionlint`, `lint`, `typecheck`, `check-docs`, and `pr-title`.

## Proposal

Split the `test` job into `test-lua` and `test-ts`, which run at the same time. `test-lua` runs the Lua tests with coverage, then the contract test without coverage. `test-ts` runs the other TypeScript tests with coverage. Each job writes its own summary and uploads its own artifact.

The contract test runs in `test-lua` because that job already runs `npm ci`, so vitest is installed there. A separate contract job would wait for `test-lua` and add its own 20 seconds of setup. The split cuts the longest job from about 58 seconds to about 40.

## Tasks

1. **Scripts.** Commit: `test: split npm run coverage into Lua, contract, and TypeScript runs`.
	- In `package.json`, add `test:contract`, which runs `vitest run packages/core/bridge/test/contract.test.ts`.
	- Add `coverage:ts`, which runs `vitest run --coverage --exclude packages/core/bridge/test/contract.test.ts`.
	- Make `coverage` run `coverage:lua`, `test:contract`, and `coverage:ts` in that order.
	- Update the `npm run coverage` line in [testing.md](../rules/testing.md).
2. **Jobs.** Commit: `ci: split the test job into test-lua and test-ts`.
	- In `.github/workflows/ci.yml`, replace `test` with `test-lua` and `test-ts`.
	- `test-lua` keeps the Lua and rocks steps and runs `npm run coverage:lua` and `npm run test:contract`. It puts the Lua table in its job summary and uploads `coverage/lua/` as `lua-coverage-report`.
	- `test-ts` runs `npm run coverage:ts`. It puts the TypeScript tables in its job summary and uploads `coverage/` as `coverage-report`.
	- Update the CI lines in [testing.md](../rules/testing.md), then delete this file and its row in the [index](README.md).
3. **Ruleset.** Before you merge, replace `test` with `test-lua` and `test-ts` in the required checks of the `main-protection` ruleset. If you merge first, `main` keeps waiting for a `test` check that no longer runs.

## Done when

The Lua and TypeScript tests run in separate jobs, each reports its coverage, and the `main-protection` ruleset requires the new jobs in place of `test`.
