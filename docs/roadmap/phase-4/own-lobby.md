# Lobby of the mod's own

Test whether a menu button of the mod's own can open a lobby with human, agent, and AI seats, and host or load the game with the tuner open. Part of [phase 4](README.md).

A mod can add a main menu button that opens a screen of its own, as [mod-lua.md](../../findings/lua/front-end/mod-lua.md#what-we-know-now) shows. A mod can't add a server type, so the lobby hosts an online game with `SERVER_TYPE_STEAM`. See [multiplayer.md](../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans).

The first scope is one person, agents, and native AIs on one machine. Other people over the network come in a later phase.

## Tasks

1. **Host from a button.** In a test mod, open a screen with a seat list from the main menu. Give each seat a human, agent, or AI choice, and host from its **Start** button with no call from the tuner. Commit: `docs: test a lobby of the mod's own`.
2. **The "joining" screen.** Find what keeps the game's screen at "joining", and start the map without showing it. Check that a failed start returns to the menu. Commit: `docs: test starting a game from the mod's lobby`.
3. **Local games.** Give the menu entry a submenu with **Local** and **Online**. Start a local game with no connection, with agents in human seats and the tuner open. Commit: `docs: test human seats in a local game`.
4. **Load from a button.** In the test mod, add a button that opens the game's load screen as [human-seat-saves.md](../../findings/tuner/human-seat-saves.md#from-the-games-load-screen) describes, with the handler that launches the game.

   Load a save of an online game and one of a local game, each with two marked agents, with no call from the tuner.

   Check the seats, the marks, and the tuner. Then load a single-player save from the main menu's **Load Game**, and check that the handler doesn't launch it. Commit: `docs: test loading a game from the mod's menu`.

## Done when

A finding says whether you can set up, start, and load a game with agents from the mod's menu buttons alone.

## Record

- [findings/tuner/local-human-seats.md](../../findings/tuner/local-human-seats.md): human seats in a local game.
- [findings/tuner/human-seat-saves.md](../../findings/tuner/human-seat-saves.md): the load from a mod's button.
- [findings/lua/front-end/](../../findings/lua/front-end/README.md): a new file for the lobby, with its index row.
