# Notifications that show an agent's at a switch

While an agent has the seat, your notification list shows the agent's. Late in a game, that lasts about 5 s a round.

This debt blocks no phase or step. The list is yours again once your seat is back.

## Now

- Four panels [read the viewer](../design/agents/cover-and-spectator.md#your-panels) instead of the local player, so they stay yours. The notification panel doesn't.
- With the same change in the notification panel, late games [crashed or froze](../findings/lua/computer-slots/stall-cause.md#which-fix-it-comes-with). Both freezes were in a loop that this panel called.

## Proposal

Keep the panel's own state out of it. Its script loads every imported file whose name starts with `NotificationPanel_`, so a file of ours can change it without replacing it. Try these in order, and keep the first that works:

- Hide the list while an agent has the seat, and show it again once your seat is back.
- Skip the panel's own handling of the change of local player while the viewer stays the same, and drop the agent's notifications as they come.

## Questions

- What does the panel do at a change of local player, and what of it goes wrong with the change? The first question in [stall-cause.md](../findings/lua/computer-slots/stall-cause.md#questions) is the same one.
- Does a notification of yours that comes during a switch still show afterward?

## Done when

In 15 late rounds with two agents, the list never shows an agent's notification, none of yours is lost, and the game doesn't crash or freeze.
