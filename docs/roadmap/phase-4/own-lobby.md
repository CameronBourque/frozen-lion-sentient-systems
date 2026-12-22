# Lobby of the mod's own

Test whether a menu button of the mod's own can open a lobby with human, agent, and AI seats, and host the game with the tuner open. Part of [phase 4](README.md).

A mod can add a main menu button that opens a screen of its own, as [mod-lua.md](../../findings/lua/front-end/mod-lua.md#what-we-know-now) shows. A mod can't add a server type, so the lobby hosts with `SERVER_TYPE_STEAM`. See [multiplayer.md](../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans).

The first scope is one person, agents, and native AIs on one machine. Other people over the network come in a later phase.

## Tasks

1. **Host from a button.** In a test mod, open a screen with a seat list from the main menu. Give each seat a human, agent, or AI choice, and host from its **Start** button with no call from the tuner. Commit: `docs: test a lobby of the mod's own`.
2. **The "joining" screen.** Find what keeps the game's screen at "joining", and start the map without showing it. Check that a failed start returns to the menu. Commit: `docs: test starting a game from the mod's lobby`.

## Done when

A finding says whether you can set up and start a game with agents from a menu button alone.

## Record

- [findings/lua/front-end/](../../findings/lua/front-end/README.md): a new file for the lobby, with its index row.
