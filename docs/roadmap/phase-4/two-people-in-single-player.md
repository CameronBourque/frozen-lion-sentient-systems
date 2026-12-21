# Two people in single player

Test whether a second person can play a held-back player in a single-player game, with the view following the human player at each switch. Part of [phase 4](README.md).

The hold-back handler moves the human player to each held-back player at its turn start, as [hold-back.md](../../findings/lua/computer-slots/hold-back.md#what-we-know-now) shows. The game doesn't care whether a person or an agent plays that turn. Each switch throws a `UnitFlagManager.lua` error, and one run froze after three switches.

## Tasks

1. **The view at each switch.** Hold back player 1 with the handler in [hold-back.md](../../findings/lua/computer-slots/hold-back.md#method), and play its turns by hand. At each turn start of player 0 and player 1, check that these show only that player's own view:

   - the fog of war,
   - the unit flags and the city banners,
   - the notifications and the top panel,
   - the screens on the launch bar.

   Check whether a popup of one player, such as a completed tech, opens on the other player's turn. Commit: `docs: test the view when a second person plays`.
2. **The freeze.** Find the cause of the `UnitFlagManager.lua` error at each switch and of the freeze, question 3 in [hold-back.md](../../findings/lua/computer-slots/hold-back.md#questions).

   Try a fix from the UI state, such as rebuilding the unit flags after the switch, over at least 20 switches. Commit: `docs: find the cause of the freeze after a switch`.

## Done when

A finding says what follows the human player at each switch and what still shows the other player's view. Question 3 in [hold-back.md](../../findings/lua/computer-slots/hold-back.md#questions) is answered, or the finding names what is left to try.

## Record

- [findings/lua/computer-slots/](../../findings/lua/computer-slots/README.md): a new file for the view at each switch, with its index row.
- [findings/lua/computer-slots/hold-back.md](../../findings/lua/computer-slots/hold-back.md#questions): answer question 3, and add the method and results.
- [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test): a new question in the computer slot test, with its answer.
- [design/agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md#cover-card): what the cover card must hide that the switch doesn't.
- [risks.md](../../risks.md): a risk for the freeze, if its cause stays unknown.
