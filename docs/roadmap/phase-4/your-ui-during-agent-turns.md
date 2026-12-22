# Your UI during agent turns

Test whether your whole screen can stay yours while an agent plays, with no broken banner and no way to act for the agent by accident. Part of [phase 4](README.md).

The human player can move to an agent while the fog of war stays with you, and replacing two functions in each UI state keeps the panels yours too. [own-panels.md](../../findings/lua/computer-slots/own-panels.md#what-we-know-now) has what works and what is still wrong.

This step changes no code in the mod. Its result decides whether the cover card is needed, so it comes before the game mode is chosen.

## Tasks

1. **City banners.** Run the turn 96 save to turn 110 with the banner rebuild skipped at each switch, then with the override alone and with the switch that keeps the view alone. Check the banners and the pause at each switch. Commit: `docs: test city banners during agent turns`.
2. **Turn button and notifications.** On an agent's turn, with End Turn blocked, click the turn button. Check whose notifications show, and find a way to hide the agent's. Check that the arrows never select an agent's unit. Commit: `docs: test the turn button and notifications during agent turns`.
3. **Leader screens and popups.** Let an AI open a leader screen with the agent. Raise the agent's civic, boost, historic moment, and World Congress popups, and one popup of yours, during the agent's turn.

   Check that only yours shows, and that the agent still gets each event in its state. Commit: `docs: test leader screens and popups during agent turns`.
4. **Loading the override.** Find a way to replace the functions in the states that refused it, and to do it again after each load. Compare the bridge sending it through the tuner with the core mod's own files. Commit: `docs: test how the UI override loads`.

## Done when

A finding answers each question in [own-panels.md](../../findings/lua/computer-slots/own-panels.md#questions), and says whether you can watch your own screen through an agent's whole turn.

## Record

- [findings/lua/computer-slots/own-panels.md](../../findings/lua/computer-slots/own-panels.md): the results.
- [design/agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md#cover-card): whether the cover card is still needed, and when.
- [risks.md](../../risks.md): the stall risk, if skipping the banner rebuild shortens the pauses.
