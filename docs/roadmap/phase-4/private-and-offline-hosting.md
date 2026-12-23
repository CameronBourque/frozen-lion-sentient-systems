# Private and offline hosting

Test whether anyone else can find a game hosted with `SERVER_TYPE_STEAM`, and whether it starts offline. Part of [phase 4](README.md).

The game starts a Steam game server even for one person on one machine, and doesn't host when Civ VI starts offline. See [multiplayer.md](../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans).

## Tasks

1. **Who can join.** With `PRIVATE_GAME` on, look for the game from a second Steam account and in Steam's server list. Commit: `docs: test who can find a hosted game`.
2. **Offline.** Host with Steam in offline mode. With Steam signed in and no network, the results are in [multiplayer.md](../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans). Check whether a game goes on when the network drops during it. Commit: `docs: test hosting a game offline`.

## Done when

A finding says whether anyone else can find or join the game with `PRIVATE_GAME` on, and whether it starts with no connection to Steam.

## Record

- [findings/tuner/multiplayer.md](../../findings/tuner/multiplayer.md#questions): question 2.
- [risks.md](../../risks.md): the risk that a stranger joins, and the fallback if a game needs Steam or the 2K account online.
