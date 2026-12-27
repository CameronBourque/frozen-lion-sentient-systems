# Agent players mod

Create the agent players mod, and test what it can share with core. Part of [phase 4](README.md).

The mod's part of the work is in [architecture.md](../../design/architecture.md#core-boundary). Today, `packages/agents/` holds only a README.

## Tasks

1. **Mod.** Add `packages/agents/mod/SentientSystemsAgents.modinfo`, which depends on the core mod, and a UI script that loads in game. Start each file name with `SentientSystemsAgents_`.

   Add the mod to the list in `link-mod`, and its folder to `.busted` and `.luacov`, so its Lua gets the same tests and coverage as core's. Its tests add the mod to core's test loader, so this pull request changes nothing in `packages/core/`.

   Give the mod its required core range, as [versioning.md](../../design/versioning.md#bump-rules) says for versions below `1.0.0`, with the current core as its minimum. Add the `.modinfo` to the package's `extra-files` in `release-please-config.json`. Commit: `feat(agents): add the agent players mod`.
2. **Sharing.** Answer question 2 in [lua/contexts.md](../../findings/lua/contexts.md#questions) with a new game, a load, and each mod's UI script loading first. Commit: `docs: test what two mods share`.

If the UI states can't share, choose another way in [architecture.md](../../design/architecture.md#player-list) before the [player list](player-list.md) step.

## Done when

The game lists both mods, the agent players mod's script loads after a new game and a load, and the finding says whether each mod can read a value and call a function of the other before the first turn event.

## Record

- [findings/lua/contexts.md](../../findings/lua/contexts.md): what two mods' UI states share, and when.
- [design/architecture.md](../../design/architecture.md#player-list): how the two mods share the list.
- [design/versioning.md](../../design/versioning.md#bump-rules): the core range that the mod starts with.
- [rules/testing.md](../../rules/testing.md#tests-and-coverage): where the mod's Lua tests go.
- [packages/agents/README.md](../../../packages/agents/README.md): how to link and test the mod.
