# Long local game

Test how long the agents' turn ends pause a local game late in the game, and whether your screen stays yours. Part of [phase 4](README.md).

Only the first three turns of a local game were played. In a hosted game, the turn ends took about 14 s a round for two agents, as [late-turn-ends.md](../../findings/tuner/late-turn-ends.md#what-we-know-now) shows.

## Tasks

1. **Pauses.** Load the turn 96 save in [switch-stalls.md](../../findings/lua/computer-slots/switch-stalls.md#method) with `SERVER_TYPE_NONE`. Make two agents' seats human, as [local-human-seats.md](../../findings/tuner/local-human-seats.md#method) says.

   Use the DLL in `tmp/dll-loader/`, with the hooks of [human-deals.md](../../findings/dll/human-deals.md#method), so that no AI request stops a round.

   Run 15 rounds, then 5 with four agents, with a status request every 2 s. Record the pause at each round, any stall, any turn that begins again, and any seat lost to the native AI. Commit: `docs: time a local game late in the game`.
2. **Your screen.** Add the four fixes in [your-screen-switch.md](../../findings/tuner/your-screen-switch.md#method), and run three rounds. In each agent's turn, give it an order before its turn end.

   Check that your fog of war, panels, and camera stay yours, that no agent's unit flag shows, and that no order makes your turn active again. Commit: `docs: test your screen in a local game`.

## Done when

A finding gives the pause of a round late in a local game for two and four agents, says whether any round stalled or lost a seat, and says whether the fixes keep your screen.

## Record

- [findings/tuner/local-human-seats.md](../../findings/tuner/local-human-seats.md#questions): questions 1 and 3.
- [risks.md](../../risks.md): the stall risk.
