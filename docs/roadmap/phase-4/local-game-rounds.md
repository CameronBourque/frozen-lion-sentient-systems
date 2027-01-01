# Long local rounds

Play a late local game beside two real agents, and fix what the hosted game doesn't show. Part of [phase 4](README.md).

No real agent has played simultaneous turns in a local game. See the [risk](../../risks/games.md).

## Tasks

1. **Rounds.** Play 15 late rounds with simultaneous turns, through a World Congress. Then play 5 beside DeDesync. Watch for [the stop on turn 101](../../findings/dll/ai-requests/keeping.md#a-stop-on-turn-101), whose cause isn't known. Commit: `docs: play long local rounds beside two agents`.

## Done when

No round stops, crashes, or loses a seat, and each agent plays each turn once.

## Record

- [findings/tuner/turns/turn-style-data.md](../../findings/tuner/turns/turn-style-data.md#questions): the World Congress, and DeDesync.
- [findings/dll/ai-requests/keeping.md](../../findings/dll/ai-requests/keeping.md#questions): whether a round stops as it did on turn 101.
- [findings/tuner/local-screen.md](../../findings/tuner/local-screen.md): what your screen shows.
- [risks/games.md](../../risks/games.md): the local game's risk.
