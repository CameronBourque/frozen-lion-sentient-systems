# Lua install cache

The `test` job builds Lua and installs busted, luacov, and cluacov from source on every run.

This debt blocks no phase or step. It is a CI speed debt, and the first in the [index](README.md) to pick up, because the install takes longer than the tests.

## Now

- The `test` job in `.github/workflows/ci.yml` runs `leafo/gh-actions-lua@v13` with Lua 5.1.5, then `leafo/gh-actions-luarocks@v6`, then `luarocks install busted && luarocks install luacov && luarocks install cluacov`.
- In the runs of 2026-12-01, building Lua took 10 to 21 seconds and installing the rocks 9 to 12 seconds, so about 20 to 30 seconds of each run.
- In the last run of 2026-12-03, after `cluacov` joined the rocks, building Lua took 35 seconds and installing the rocks 16 seconds, out of 112 seconds for the whole job. The Lua and TypeScript tests together took 27 seconds.
- busted installs eight dependency rocks, such as `penlight` and `luassert`, each from luarocks.org.
- `actions/setup-node` already caches the npm downloads with `cache: npm`.

## Proposal

Cache the Lua install and the `.luarocks` folder with `actions/cache`, keyed on the Lua version and the list of rocks. On a hit, skip the build and the install.

## Questions

- Does `leafo/gh-actions-lua` already cache its build? Its README at the tagged version answers this.
- Does a pinned list of rock versions belong in a file, so the cache key changes when a version changes?

## Done when

A CI run with a warm cache skips building Lua and installing the rocks, and the Lua tests pass.
