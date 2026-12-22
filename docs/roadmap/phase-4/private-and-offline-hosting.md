# Private and offline hosting

Test whether anyone else can find a game hosted with `SERVER_TYPE_STEAM`, and whether it starts offline. Part of [phase 4](README.md).

The game starts a Steam game server even for one person on one machine, and didn't host while the 2K account was offline. See [multiplayer.md](../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans).

## Tasks

1. **Who can join.** With `PRIVATE_GAME` on, look for the game from a second Steam account and in Steam's server list. Commit: `docs: test who can find a hosted game`.
2. **Offline.** Host with Steam in offline mode, and with no network. Commit: `docs: test hosting a game offline`.

## Done when

A finding says whether anyone else can find or join the game with `PRIVATE_GAME` on, and whether it starts with no connection to Steam.

## Record

- [findings/tuner/multiplayer.md](../../findings/tuner/multiplayer.md#questions): question 2.
- [risks.md](../../risks.md): the risk that a stranger joins, and the fallback if a game needs Steam or the 2K account online.
