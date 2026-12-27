# Phase 4: agent players mod steps

The done steps of [phase 4](../README.md) that set up the agent players mod.

## Tools for a second mod

Pull request: test: run the Lua tests for a second mod.

It made the mod link and the Lua test loader work for more than one mod.

- **Mod link.** `npm run link-mod` links and removes each mod in a list. When one mod can't be linked, it still links the others and exits 1.
- **Test loader.** `Game.addMod` adds another mod for one test file, so the agents mod's tests need no change in `packages/core/`.
- **Not tested.** The agent players mod itself, because it doesn't exist yet. The tests use a small second mod in `Test/SecondMod/`.

Where the results live:

- The mod link is in [packages/core/mod/README.md](../../../../packages/core/mod/README.md#install-for-testing).
- The test loader is in [rules/testing.md](../../../rules/testing.md#tests-and-coverage).
