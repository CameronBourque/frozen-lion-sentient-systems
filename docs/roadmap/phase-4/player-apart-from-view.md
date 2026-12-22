# Player apart from the view

Test whether the human player can move to an agent while the view stays with you, and whether a game of the mod's own can keep the tuner open with two humans. Part of [phase 4](README.md).

The hold-back handler calls `PlayerManager.SetLocalPlayerAndObserver`, which moves the player who acts and the view together. Each switch then floods the UI with visibility events, and late in a game some switches stall it for minutes, as [switch-stalls.md](../../findings/lua/computer-slots/switch-stalls.md#what-we-know-now) shows.

If the view stays with you, the agent's view never shows, and the cover card is needed only at the swaps. Hotseat swaps the view with no stall, but it closes the tuner, as [tuner/multiplayer.md](../../findings/tuner/multiplayer.md#hotseat) shows.

## Tasks

1. **A switch without the view.** List the functions of `PlayerManager` in `GameCore_Tuner` and in a UI state, the way [hold-back.md](../../findings/lua/computer-slots/hold-back.md#method) lists an object's functions. Find a call that moves the human player without the view, or try `SetLocalPlayerAndObserver` followed by `SetLocalObserverTo(0)`.

   With the hold-back handler changed to that call, check on a held-back player's turn:

   - whether the native AI stays held back, and the requests in [requests.md](../../findings/lua/computer-slots/requests.md#what-we-know-now) still act for that player,
   - which parts of the view stay with player 0: the fog, the flags and banners, the top panel, the notifications, the launch bar, and the popups,
   - whether the visibility events flood the UI at each switch.

   Commit: `docs: test a switch that keeps the view`.
2. **Its stalls.** If the first task's switch works, run it from the turn 96 save in [switch-stalls.md](../../findings/lua/computer-slots/switch-stalls.md#method) to turn 110, with its status request every 2 s. Commit: `docs: time a switch that keeps the view late in a game`.
3. **The tuner with two humans.** From the tuner in `MainMenu`, set two slots to `SS_TAKEN` and host with each server type in `ServerType`, and with each hotseat setting that `GameConfiguration` can set. Check whether port 4318 stays open in game, and how many players are human.

   [tuner/multiplayer.md](../../findings/tuner/multiplayer.md#several-humans-in-single-player) has the tries so far.

   Commit: `docs: test the tuner in a hosted game with two humans`.

## Done when

A finding says whether the human player can move without the view, which parts of the view stay with you, and whether that switch stalls late in a game. Another says whether any host keeps the tuner open with two humans.

## Record

- [findings/lua/computer-slots/](../../findings/lua/computer-slots/README.md): a new file for the switch that keeps the view, with its index row.
- [findings/tuner/multiplayer.md](../../findings/tuner/multiplayer.md#several-humans-in-single-player): the hosting tries.
- [findings/state/tile-visibility.md](../../findings/state/tile-visibility.md#questions): what `SetLocalObserverTo` showed, for question 1.
- [design/agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md#cover-card): when the card must show, if the view stays with you.
- [risks.md](../../risks.md): the stall risk, if the switch that keeps the view doesn't stall.
