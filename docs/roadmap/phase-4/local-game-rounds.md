# Long local rounds

Play a late local game beside two real agents, and fix what the hosted game doesn't show. Part of [phase 4](README.md).

No real agent has played simultaneous turns in a local game. See the [risk](../../risks/games.md).

## Tasks

1. **Traders.** A trader's flag can [stay on land you can't see](../../findings/tuner/local-screen.md#what-we-know-now). Check a flag again when its unit moves. Commit: `fix(agents): hide an agent's trader when it leaves your sight`.
2. **Rounds.** Play 15 late rounds with simultaneous turns, through a World Congress. Then play 5 beside DeDesync, and 5 beside Civ6 Performance (Full). Commit: `docs: play long local rounds beside two agents`.

## Done when

No round stops, crashes, or loses a seat, and each agent plays each turn once.

## Record

- [findings/tuner/turns/turn-style-data.md](../../findings/tuner/turns/turn-style-data.md#questions): the World Congress, and the two mods.
- [findings/tuner/local-screen.md](../../findings/tuner/local-screen.md): what your screen shows.
- [risks/games.md](../../risks/games.md): the local game's risk.
