# One CI test job

The `test` job runs the Lua tests and then the TypeScript tests in one job, so the TypeScript tests wait for the Lua tests.

This debt blocks no phase or step. It is a CI speed debt. Pick it up only if the job is still slow with the Lua build and the rocks cached, as [testing.md](../rules/testing.md) describes.

## Now

- `npm run coverage` in `package.json` runs `npm run coverage:lua`, then `vitest run --coverage`.
- In the last run of 2026-12-03, the whole `test` job of `.github/workflows/ci.yml` took 112 seconds. That run had the `cluacov` hook and the Lua test loader that compiles each mod file once.
- In that run, building Lua took 35 seconds and installing the rocks 16 seconds. The Lua tests took 10.5 seconds and the TypeScript tests 14.5 seconds, one after the other.
- So the split takes about 15 seconds off the longest path, while the Lua install took about 50 seconds. CI has cached the Lua build and the rocks since that run.
- The same job installs Lua, LuaRocks, busted, and luacov, which the TypeScript tests don't need.
- The job puts both coverage tables in one job summary and uploads one `coverage-report` artifact. [testing.md](../rules/testing.md) describes them.
- `packages/core/bridge/test/contract.test.ts` reads the fixtures in `packages/core/bridge/test/lua-fixtures/`, which Git ignores.
- The Lua tests write those fixtures through `Record` in `packages/core/mod/Test/Game.lua`. So the TypeScript tests need the Lua tests to run first in the same job, or a fixtures artifact from the Lua job.
- The `main-protection` ruleset requires a check named `test`, with `actionlint`, `lint`, `typecheck`, `check-docs`, and `pr-title`.

## Proposal

Split the `test` job into `test-lua`, which runs `npm run coverage:lua`, and `test-ts`, which runs `vitest run --coverage`. Each job writes its own summary and uploads its own artifact.

Because of the contract test, either `test-ts` waits for `test-lua` and downloads the fixtures as an artifact, which saves little time, or `contract.test.ts` moves into `test-lua` and the rest of `test-ts` runs at once. Only the second saves time, about 12 seconds.

## Questions

- Does `contract.test.ts` run in the Lua job after busted, with vitest installed there, or wait in its own small job?

## Done when

The Lua and TypeScript tests run in separate jobs, each reports its coverage, and the `main-protection` ruleset requires the new jobs in place of `test`.
