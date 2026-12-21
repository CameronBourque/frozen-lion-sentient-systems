# Game hosted by the bridge

Test whether the bridge can set up the slots, mark the agents, and host a game from the main menu, with no setup screen. Part of [phase 4](README.md).

The tuner already hosts a game from the `MainMenu` state with no click. See [lua/front-end/game-setup.md](../../findings/lua/front-end/game-setup.md) and [lua/slots.md](../../findings/lua/slots.md).

## Tasks

1. **Marked slots.** From the tuner at the main menu, set up a game with you in slot 0 and two agents in computer slots, with a mark from [findings/lua/setup-screen/player-marks.md](../../findings/lua/setup-screen/player-marks.md#what-we-know-now).

   A player configuration value written in `MainMenu` before the host read `true` in game and after a reload, confirmed on 2026-12-20.

   Hold back the native AI for them in the way [findings/lua/computer-slots/hold-back.md](../../findings/lua/computer-slots/hold-back.md#what-we-know-now) describes. Host the game, and check each slot's status and mark in game.

   Commit: `docs: test hosting a game with marked agent slots`.
2. **Reload.** Save, quit to the main menu, and load the save. Check that the marks and the held-back native AI survive. Commit: `docs: test a hosted game's marks across a reload`.

## Done when

[lua/slots.md](../../findings/lua/slots.md) says whether the bridge can host a game with marked agent slots that survive a reload.

## Record

- [findings/lua/slots.md](../../findings/lua/slots.md): the method and results.
