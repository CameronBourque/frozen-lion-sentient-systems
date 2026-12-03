# Lua install cache

The `test` job builds Lua and installs busted, luacov, and cluacov from source on almost every run, because pull requests can't restore each other's caches.

This debt blocks no phase or step. It is a CI speed debt, and the first in the [index](README.md) to pick up, because the install takes longer than the tests.

## Now

- The `test` job in `.github/workflows/ci.yml` runs `leafo/gh-actions-lua@v13` with Lua 5.1.5, then `leafo/gh-actions-luarocks@v6`, then `luarocks install busted && luarocks install luacov && luarocks install cluacov`.
- In the runs of 2026-12-01, building Lua took 10 to 21 seconds and installing the rocks 9 to 12 seconds, so about 20 to 30 seconds of each run.
- In the last run of 2026-12-03, after `cluacov` joined the rocks, building Lua took 35 seconds and installing the rocks 16 seconds, out of 112 seconds for the whole job. The Lua and TypeScript tests together took 27 seconds.
- busted installs eight dependency rocks, such as `penlight` and `luassert`, each from luarocks.org.
- `leafo/gh-actions-lua@v13` caches its build in `.lua/` by default, under the key `lua:5.1.5:linux:x64:`. Its `buildCache` input turns the cache off.
- `leafo/gh-actions-luarocks@v6` builds LuaRocks in about 1 second, installs the rocks into `.luarocks/` in the workspace, and caches nothing. It also sets `PATH`, `LUA_PATH`, and `LUA_CPATH`.
- `actions/setup-node` caches the npm downloads with `cache: npm`, but the log of the last run says `npm cache is not found`.
- CI runs only on `pull_request`, so each run saves its caches under its pull request's ref, such as `refs/pull/197/merge`.
- A pull request restores caches only from its own ref and from `main`, and `main` has none. In the 8 runs before 2026-12-03 20:00 UTC, the Lua cache hit twice, both on a second push to one pull request.
- On 2026-12-03, the repo's caches used 10.48 GB against the GitHub limit of 10 GB, so GitHub evicts the oldest. Most of that is one npm cache of about 392 MiB for each pull request.

## Proposal

Run CI on pushes to `main`, so every pull request restores the Lua build and the npm downloads from `main`. Then cache `.luarocks/` with `actions/cache`, keyed on the Lua version and pinned rock versions, and skip the install on a hit.

The pinned versions sit in one `env` value in `ci.yml`, which both the install and the cache key read. Only CI uses them, so they need no file of their own.

## Tasks

1. **Run CI on main.** In `.github/workflows/ci.yml`, add `push: branches: [main]` to `on`. Commit: `ci: run CI on pushes to main so pull requests restore its caches`.
2. **Cache the rocks.** In the `test` job, add a `ROCKS` value to `env` with busted `2.3.0-1`, luacov `0.17.0-1`, and cluacov `1.0.0-1`. After the LuaRocks step, restore `.luarocks/` with `actions/cache`, keyed on the runner OS, the Lua version, and `ROCKS`.

   Run `luarocks install` only on a miss. In [testing.md](../rules/testing.md), say that CI caches the Lua build and the rocks, and where to change the rock versions. Update the numbers in [ci-test-jobs.md](ci-test-jobs.md#now), then delete this file and its index row. Commit: `ci: cache the LuaRocks tree`.

Both tasks go in one pull request.

## Done when

On the second push to that pull request, the `test` job log shows a hit on the `.luarocks/` cache with no `luarocks install`, and the Lua tests pass.

On the first pull request opened after it merges, the log shows `gh-actions-lua: Cache restored`, an npm cache hit, and the `.luarocks/` hit, all restored from `main`.
