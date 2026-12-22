# Long games in human seats

Test whether the agents' turn end stays clean late in a game, with more agents, and how long it pauses the game. Part of [phase 4](README.md).

The turn end still switches the local player once for each agent. In single player, a switch paused a late game for 3 to 6 s, and some switches stalled it for minutes, as [switch-stalls.md](../../findings/lua/computer-slots/switch-stalls.md#what-we-know-now) shows.

## Tasks

1. **A late save.** Try to load the single-player turn 96 save in [switch-stalls.md](../../findings/lua/computer-slots/switch-stalls.md#method) with `SERVER_TYPE_STEAM` and two agents in human seats. If it doesn't load that way, make a late game with human seats. Commit: `docs: test a late game with agents in human seats`.
2. **Pauses.** Load the save from [human-seat-saves.md](../../findings/tuner/human-seat-saves.md#from-a-single-player-save).

   Run 15 rounds with two agents, then 5 with four, with the turn end in [human-seats.md](../../findings/tuner/human-seats.md#method), and a status request every 2 s. Record the pause at each round, any stall, and any city banner wider than the screen. Commit: `docs: time the agents' turn ends late in a game`.

## Done when

A finding gives the pause of a round late in a game for two and four agents, and says whether any round stalled or lost a seat to the native AI.

## Record

- [findings/tuner/human-seats.md](../../findings/tuner/human-seats.md#questions): question 1.
- [risks.md](../../risks.md): the stall risk.
