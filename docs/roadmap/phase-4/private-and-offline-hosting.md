# Private and offline hosting

Test whether anyone else can find a game hosted with `SERVER_TYPE_STEAM`, and what still works offline. Part of [phase 4](README.md).

The game starts a Steam game server even for one person on one machine, and doesn't host when Civ VI starts offline. See [multiplayer.md](../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans). A local game needs no connection, as [local-human-seats.md](../../findings/tuner/local-human-seats.md) shows.

## Tasks

1. **Who can join.** The checks from the host's own computer and with a Steam friend who doesn't own Civ VI are done. With someone who owns it, answer the [questions left](../../findings/tuner/hosted-game-search.md#questions). Commit: `docs: test who can find a hosted game`.
2. **Offline.** Done. The results are in [offline-hosting.md](../../findings/tuner/offline-hosting.md). Commit: `docs: test hosting a game offline`.

## Done when

A finding says whether anyone else can find or join the game with `PRIVATE_GAME` on, and whether a local game starts with Steam in offline mode.

## Record

- [findings/tuner/hosted-game-search.md](../../findings/tuner/hosted-game-search.md): who can find or join the game.
- [findings/tuner/offline-hosting.md](../../findings/tuner/offline-hosting.md): what works offline.
- [risks.md](../../risks.md): the risk that a stranger joins, and the fallback if a game needs Steam or the 2K account online.
