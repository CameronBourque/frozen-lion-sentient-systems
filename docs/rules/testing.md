# Test rules

How the tests run, where they go, and the coverage they need, in every package. Lint is in [code/lint.md](code/lint.md).

## Tests and coverage

- `npm test` runs Vitest. Put code in a `src/` folder and tests in a `test/` folder beside it, in each package and script folder.

  `test/` mirrors `src/`, so the tests for `src/tuner/framing.ts` go in `test/tuner/framing.test.ts`. Shared test helpers go in `test/` too. Give each rule a case that it catches and a case that it lets through.

  `startGame` in `test/tuner/fake-game.ts` starts the fake game and connects a client for a test, and closes both when the test ends.
- The bridge window's page has its tests in `packages/core/app/ui/test/`. A test that needs the DOM starts with `// @vitest-environment happy-dom`, and the other tests run in Node.
- The bridge window app's Rust tests go in `packages/core/app/src-tauri/test/`, which mirrors `src/`. A test file ends in `.test.rs`, so the tests for `src/bridge.rs` go in `test/bridge.test.rs`.

  The module loads its tests at its end with `#[cfg(test)]`, `#[path = "../test/bridge.test.rs"]`, and `mod tests;`. The tests are a child module, so they reach private functions, and the test file starts with `use super::*;`.

  The folder is `test/`, not Cargo's `tests/`, because Cargo builds each file in `tests/` as its own crate. Run the tests with `cargo test` in `src-tauri/`, after `npm run app:prepare`.
- The DLL's tests go in `packages/agents/dll/test/`, and `npm run build:dll` runs them after the build on Windows. Each `.test.cpp` file is a program that loads the built DLL and fails with an exit code. Add it to `CMakeLists.txt` with `add_dll_test`.

  The tests need no game. `test/stand-in.cpp` becomes a DLL with the exports of the game's own, which records the arguments of its last call. The build puts it in folders laid out as the game's are, and leaves it out for the test of a missing DLL.

  It lacks the last export, for the test of one that the game drops.

  `test/other-mod.cpp` stands in for another mod's DLL. `next-dll.test.cpp` writes the game's two databases with the mod's own SQL, so that our DLL finds it there.

  `test/hooked-functions.cpp` replaces the list of the game's functions with one of the stand-in's. The build links it with the rest of the DLL's source into a second DLL, for `hooks.test.cpp`.

  `test/hooked-local-game.cpp` does the same for the local game DLL. `local-game-dll.test.cpp` puts that DLL beside the second one, which exports a function that asks for it, as Lua does in the game.

  `diplomacy-hooks.test.cpp` compiles `src/diplomacy.cpp` in, and calls its hooks with functions of its own in place of the game's.

  `local-game-hooks.test.cpp` does the same with `src/local-game.cpp`. That hook tells its callers apart by where they are in the game's DLL, so the test writes small callers at those places in memory of its own.

  `held-requests.test.cpp` does this for `src/held-requests.cpp`, with a stand-in for the game's sessions. Both use `test/write-jump.h` to put a function or a caller at a place.

  `game-core-sql.test.mjs` runs with Vitest instead. It runs the SQL that names the DLL on an SQLite database in memory.
- `npm run coverage` runs the tests and measures coverage. Statements, branches, functions, and lines must each stay at 98% or more, or the run fails.

  To leave a file out, add it to the coverage `exclude` list in `vitest.config.js` with a comment that gives the reason.

  `npm run coverage` runs `npm run coverage:lua`, `npm run test:contract`, and `npm run coverage:ts` in that order. `coverage:lua` writes the Lua fixtures that `test/contract.test.ts` reads. `test:contract` runs only that test, without coverage. `coverage:ts` runs the other tests with coverage.
- CI runs the tests in two jobs at the same time, so the TypeScript tests don't wait for the Lua tests.
  - The `test-lua` job installs Lua 5.1.5, LuaRocks, busted, luacov, and cluacov, and runs `npm run coverage:lua` and `npm run test:contract`. It puts the Lua coverage table in its job summary and uploads `coverage/lua/` as the `lua-coverage-report` artifact.
  - The `test-ts` job runs `npm run coverage:ts`. It puts the TypeScript coverage tables in its job summary and uploads the HTML report as the `coverage-report` artifact.
- CI runs lint, typecheck, and the tests as separate jobs in `.github/workflows/ci.yml`, plus an `actionlint` job that checks the workflow files. Lint and the tests need Node 26 or later. `.nvmrc` sets the Node version for CI.

  The `app` job runs on Windows. It installs the Rust that `rust-toolchain.toml` names, runs `npm run app:prepare`, which builds the bridge executable and the page, and runs `npm run smoke:exe`, which starts the executable, since the tests run the source with Node.

  Then it runs the app's `npm run check`, which runs rustfmt, clippy, and the Rust tests, and `cargo build --release`, which builds the app that ships.
  The `dll` job runs `npm run build:dll` on Windows with MSVC, which builds the DLL that ships and runs its tests.
- The `DLL` workflow in `.github/workflows/dll.yml` builds the DLL with MinGW-w64 on Windows, macOS, and Linux. The tests run only on Windows, so that build is the one that tests `src/stubs.S`.

  It runs only on a pull request that changes `packages/agents/dll/` or the workflow. GitHub is short of macOS machines, so a job can wait for one, and GitHub cancelled two after 15 minutes on 2026-12-31. To run it by hand, choose **Run workflow** on its page.
- CI runs on each pull request and on each push to `main`. A pull request restores caches only from its own ref and from `main`, so the runs on `main` save the caches that every pull request restores.
- Each job that runs `npm ci` caches the npm downloads. The `test-lua` job also caches the Lua build and the `.luarocks/` folder that holds the rocks. The `ROCKS` value in the job's `env` pins the rock versions, and the rocks cache key includes it. To change a rock version, edit `ROCKS`.

  The `app` job also caches the cargo build in `src-tauri/target/` with `Swatinem/rust-cache`, keyed by the Rust version and `Cargo.lock`. It saves the cache only on `main`, since a pull request's cache is one that no other pull request restores.
- The `actionlint` job builds actionlint from the version that `scripts/actionlint/go.mod` pins, with the Go that file names. It runs it from the repo root, where the ignores in `.github/actionlint.yaml` match the paths. `go.sum` checks the download, and `setup-go` caches it.

  It uses no Docker image, since Docker Hub refuses anonymous pulls from the shared runners past its rate limit. Dependabot bumps the version with a `ci` pull request. To bump it by hand, run `go get -tool github.com/rhysd/actionlint/cmd/actionlint@<version>` in `scripts/actionlint/`.

  To run it locally with Go installed, run `go -C scripts/actionlint build -o <file> github.com/rhysd/actionlint/cmd/actionlint` from the repo root, then run `<file>` from there.
- `npm run test:lua` runs busted on each mod's Lua tests, with the settings in `.busted`. Lua tests go in the mod's `Test/` folder, such as `packages/core/mod/Test/`.

  `Test/` mirrors the mod folder and uses PascalCase, as `Scripts/` and `UI/` do.

  A test file ends in `.test.lua`, so the tests for `Scripts/SentientSystemsCore_Common.lua` go in `Test/Scripts/SentientSystemsCore_Common.test.lua`.

  The core mod's `Test/` also holds the helpers that every mod's tests use.

  `Test/Game.lua` loads a mod file into an environment that matches the game's Lua. Its `include` finds files through `ImportFiles` in the `.modinfo`, as the game does, so a file missing from the `.modinfo` fails in the tests too.

  Another mod's tests add it with `Game.addMod("<path to its .modinfo>")`, once in each test file. Then `include` and `Game.run` find the files of both mods, as in a game with both on. Two mods that import the same file name raise an error.

  `Test/FakeGame.lua` fakes the game's Lua API with only the calls the core mod makes. Its core builds the shared `GameInfo` tables, players, cities, and units from a test's world table.

  Each area of the game is a feature in `Test/FakeGame/`: a file that returns an install function, registered at the end of `FakeGame.lua` in the order installs run.

  A feature adds its `GameInfo` rows, sets its globals, and attaches its calls to each player, city, and unit through hooks. A feature that adds to another's tables or rows registers after it. Each request an action sends goes in `env.requests`, so a test can check it.

  Give a new call to the feature for its area, and add a feature only for a new area.

  `Test/Helpers.lua` holds the helpers that many tests share, such as `With`, which copies a table with changes. Add a helper there once a second test file needs it.
- The Lua tests also record the JSON that each top-level call returns, such as `SentientSystems_GetState`, as fixtures in `packages/core/bridge/test/lua-fixtures/`, which `.gitignore` lists.

  `RECORDED` in `Test/Game.lua` lists the reads it wraps. It also wraps `SentientSystems_RunAction`, so every action's result is recorded under the action's name, such as `EndTurn`.

  It writes one file per call, `<call>.<test file>-<n>.json`, where `n` is the call's order in the test file. `npm run test:lua` and `npm run coverage:lua` empty the folder first.

  `CALLS` in `packages/core/bridge/test/contract.test.ts` gives each call the schema the bridge reads it with: by hand for a read, and from its [spec](../design/core/mod/actions/README.md#specs) for an action.

  The test parses each fixture with it, fails on a recorded call with no schema, and fails with a message that names `npm run test:lua` when a call has no fixtures.

  The same test checks each spec against the core mod. Each Lua function a spec calls must be a public function in `packages/core/mod/Scripts/` that takes as many parameters as the spec passes. `unit_action`'s rows must match the unit actions that the core mod lists in its reason for an unknown one.

  A fake game that leaves out a field the real game always has, such as a city's position, fails the test too, so give the fake a default.

  A fake doesn't copy a constant from the code it stands in for. The test gives the value in the fake's data, so a typo in the code fails the test.
- `npm run coverage:lua` runs busted with luacov, using the settings in `.luacov`, and prints the coverage table. Lines must stay at 98% or more, or the run fails. A mod file that no test loads counts as 0%. The report is in `coverage/lua/`.
- Lua test helpers use PascalCase, as the mod's Lua files do, but skip the `SentientSystemsCore_` prefix. The prefix keeps the game's `include` from loading another mod's file, and test files never load in the game. A test loads a helper with `require`, such as `local Game = require("Game")`.
- The Lua tests need Lua 5.1.5, because the game's Lua matches it. See [lua/dialect.md](../findings/lua/dialect.md#lua-51-comparison). To install Lua 5.1.5, LuaRocks, busted, and luacov:
  1. Run `pip install hererocks`.
  2. Run `python -m hererocks <folder> -l 5.1 -r latest`. On Windows, hererocks builds Lua with the Visual Studio C++ tools.
  3. Add `<folder>\bin` to your `PATH`.
  4. Run `luarocks install busted` and `luarocks install luacov`.

  Don't install `cluacov` on Windows. CI installs it, because its line hook in C cuts busted's time by more than half. On Windows, its hook names each file with `/` and the report adds the same file with `\` at 0%, so `npm run coverage:lua` fails.
