# Private and offline hosting

Test whether anyone else can find a game hosted with `SERVER_TYPE_STEAM`, and what still works offline. Part of [phase 4](README.md).

The game starts a Steam game server even for one person on one machine, and doesn't host when Civ VI starts offline. See [multiplayer.md](../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans). A local game needs no connection, as [local-human-seats.md](../../findings/tuner/local-human-seats.md) shows.

## Tasks

1. **Who can join.** With `PRIVATE_GAME` on, look for the game from a second Steam account and in Steam's server list. With it off, check whether the game's own server browser lists the game, and whether it can filter by mod. Commit: `docs: test who can find a hosted game`.
2. **Offline.** Start a local game with Steam in offline mode. Check whether a hosted game goes on when the network drops during it. Commit: `docs: test hosting a game offline`.

## Done when

A finding says whether anyone else can find or join the game with `PRIVATE_GAME` on, and whether a local game starts with Steam in offline mode.

## Record

- [findings/tuner/multiplayer.md](../../findings/tuner/multiplayer.md#questions): question 2.
- [risks.md](../../risks.md): the risk that a stranger joins, and the fallback if a game needs Steam or the 2K account online.
