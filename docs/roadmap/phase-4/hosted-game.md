# Hosted game

Start a private hosted game from the lobby, and say why when the game refuses. Part of [phase 4](README.md).

The calls are in [own-lobby.md](../../findings/lua/front-end/own-lobby.md#method). The [local game](local-game.md) that takes over when the host is refused is a later step.

Put the code that hosts a game in the agent players mod's `Test.lua`, because `include` [doesn't find a new file after a game](../../findings/lua/front-end/mod-lua.md#what-we-know-now).

## Tasks

1. **Start.** Make **Start** set up the seats and host with `INTERNET` defaults, `PRIVATE_GAME` on, no turn timer, and `SERVER_TYPE_STEAM`. Launch the game once `Network.IsInSession()` is true.

   Leave the "joining" screen up, because [hiding it can crash the game](../../findings/lua/front-end/joining-screen.md#what-we-know-now). Commit: `feat(agents): start a hosted game from the lobby`.
2. **Refused host.** When `Network.IsInSession()` is false after the host call, show a message that names what a hosted game needs, and stay in the lobby. Commit: `feat(agents): say why a game can't start`.

## Done when

A game with two human seats and an AI reaches turn 1 with one click and with the tuner open, also after an exit from a game. With Steam in offline mode, **Start** shows the message.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md#local): the hosted game as built.
