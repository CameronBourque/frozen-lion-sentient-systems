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

## Agent players mod

Pull request: feat(agents): add the agent players mod.

It added the mod in `packages/agents/mod/`, and tested what its UI script can share with core's.

- **The mod.** It depends on the core mod, and its UI script prints the mod's version when a game loads. The game listed it, and the script loaded after a new game and after a load.
- **Sharing.** Each mod read the other's values and called its function before the first turn event of a new game, and by the time a load ended. It worked with either script loading first.
- **Old values.** What a mod shares stays until the game program restarts, even after the mod is turned off. So core makes a new shared table on each load, which the [player list](../player-list.md) step builds.
- **Not tested.** Sharing before the first turn event of a load, because no turn event had fired when the load screen closed.

Where the results live:

- What two mods share, and when, is in [findings/lua/contexts.md](../../../findings/lua/contexts.md#what-two-mods-share).
- The rules for the shared table are in [design/architecture.md](../../../design/architecture.md#player-list).
- The mod's core range is in [design/versioning.md](../../../design/versioning.md#bump-rules).
- Where each mod's Lua tests go is in [rules/testing.md](../../../rules/testing.md#tests-and-coverage).
- How to link and test the mod is in [packages/agents/README.md](../../../../packages/agents/README.md#install-for-testing).

## Lobby

Pull request: feat(agents): add a lobby to the main menu.

It added the **Sentient Systems** entry to the main menu, and the lobby that the entry opens.

- **Menu entry.** It comes after **Multiplayer** and moves like the game's own entries. It returned to its place after a game and an exit.
- **Lobby.** It has six seats, as many as the game's default map size has players. The first is yours, and each other seat is a human or an AI. It opened, changed a seat, and closed after a start of the game and after an exit from a game.
- **Not kept.** The choices stay when the lobby opens again, but not after a game or a restart. Nothing reads them until the [hosted game](../hosted-game.md) step.
- **Not tested.** The game's own menu entries other than **Game Options**, with the lobby in place.

Where the results live:

- How the mod adds the entry is in [design/agents/slot-type.md](../../../design/agents/slot-type.md#agent-option).
- How the game's own entries are built and move is in [findings/lua/front-end/menu-entry.md](../../../findings/lua/front-end/menu-entry.md#what-we-know-now).
- What the lobby does so far is in [packages/agents/README.md](../../../../packages/agents/README.md).
