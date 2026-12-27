# Hosted game

Start a private hosted game from the lobby, and turn off **Start Game** when the game can't host. Part of [phase 4](README.md).

The calls are in [own-lobby.md](../../findings/lua/front-end/own-lobby.md#method). The [local game](local-game.md) that takes over when the host is refused is a later step.

Put the code that hosts a game in the agent players mod's `Test.lua`, because `include` [doesn't find a new file after a game](../../findings/lua/front-end/mod-lua.md#what-we-know-now).

## Tasks

1. **Start.** Make **Start** set up the seats and host with `INTERNET` defaults, `PRIVATE_GAME` on, no turn timer, and `SERVER_TYPE_STEAM`. Launch the game once `Network.IsInSession()` is true.

   Leave the "joining" screen up, because [hiding it can crash the game](../../findings/lua/front-end/joining-screen.md#what-we-know-now). Commit: `feat(agents): start a hosted game from the lobby`.
2. **No connection.** Gray out **Start Game** while `Network.IsInternetLobbyServiceAvailable()` is false, as the game does with its **Internet** button. Its tooltip names what a hosted game needs.

   The button [stays gray](../../findings/lua/front-end/own-lobby.md#what-we-know-now) until Civ VI restarts online, so a refused host needs no message. Commit: `feat(agents): gray out Start Game with no connection`.

## Done when

A game with two human seats and an AI reaches turn 1 with one click and with the tuner open, also after an exit from a game. With Steam in offline mode, **Start Game** is gray, and its tooltip says why.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md#local): the hosted game as built.
