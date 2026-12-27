# Tools for a second mod

Make the mod link and the Lua test loader work for more than one mod. Part of [phase 4](README.md).

The [agent players mod](agent-players-mod.md) needs both. The test loader is in `packages/core/`, so this step has its own pull request, and the agents release [doesn't release core too](../../design/versioning.md#release-flow).

## Tasks

1. **Mod link.** Make `npm run link-mod` link and remove each mod in a list, which holds only the core mod for now. When one mod can't be linked, still try the others, and exit 1. Commit: `chore: link each mod in a list`.
2. **Test loader.** Add a function to `Test/Game.lua` that adds another mod's folder, and find each file in the mod whose `.modinfo` lists it. The game's `include` [searches every enabled mod](../../findings/lua/contexts.md#the-core-mods-states), so the test's does too.

   Fail when two mods import the same file name. Keep `Game.lua` and `FakeGame.lua` in core, where the agents mod's tests can load them and add their own mod. A list of mods in `Game.lua` would make the agents pull request change core. Commit: `test: load Lua from more than one mod`.

The agent players mod step adds its folder to `.busted` and `.luacov`, because both fail on a folder that doesn't exist.

## Done when

The script tests link and remove two mods, and a Lua test includes a file from a second mod. `npm run link-mod` still links the core mod, and core's other Lua tests pass with no edits.

## Record

- [packages/core/mod/README.md](../../../packages/core/mod/README.md#install-for-testing): what `npm run link-mod` links.
- [rules/testing.md](../../rules/testing.md#tests-and-coverage): how the test loader finds a mod's files.
