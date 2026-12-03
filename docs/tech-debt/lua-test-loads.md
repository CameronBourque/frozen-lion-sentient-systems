# Lua test loads

Each Lua test reads and compiles the core mod's files from disk again, and one load runs some files many times.

This debt blocks no phase or step. It is one of three CI speed debts, and it targets the slowest step.

## Now

- `Game.run` in `packages/core/mod/Test/Game.lua` calls `loadfile` on the mod file each time, and `env.include` calls `Game.run` for every include, as the game's `include` does.
- The tests call `Game.new()` and load what they test for each test, so the 1,149 Lua tests compile the same files over and over.
- One load runs files more than once, because each file includes the shared files again. Loading `SentientSystemsCore_State` runs 76 files, `SentientSystemsCore_Choices` 59, and `SentientSystemsCore_Actions` 97.
- On Lua 5.1 without coverage, measured on 2026-12-01 over 20 loads each, one load takes 18.9 ms for the state, 11.5 ms for the choices, and 20.1 ms for the actions.
- With each file compiled once and its `string.dump` loaded with `loadstring(code, "@" .. path)`, the same loads take 2.4 ms, 1.7 ms, and 2.9 ms.
- The effect with luacov on, as CI runs it, isn't measured.

## Proposal

In `Game.run`, keep each file's compiled code in a table the first time, and load that copy with `loadstring` and the same chunk name later. `setfenv` still gives each run its own environment, so the tests stay apart. The chunk name keeps the file's path, so luacov counts each line as before.

## Questions

- Does luacov count the lines of a chunk loaded from `string.dump` the same as one from `loadfile`? Compare the coverage report before and after.
- How much of the 17.5 seconds that busted took in the CI run of 2026-12-03, with coverage on, does the change save? The first CI run answers this.

## Done when

`Game.run` compiles each mod file once per busted run, the Lua tests and the coverage total are unchanged, and the time saved in CI is recorded in the pull request.
