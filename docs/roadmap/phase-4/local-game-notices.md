# Notices in a local game

Test whether the mod can tell you of an agent's offer or war, and tell an agent what an AI asked, in a local game. Part of [phase 4](README.md).

A hosted game makes notifications of these by itself. In a local game, none was seen, and an AI's request to an agent stops the round while the AIs play. See [local-game-wars.md](../../findings/actions/diplomacy/local-game-wars.md#what-we-know-now).

## Tasks

1. **Notices to you.** Load the turn 96 save, as [local-game-deals.md](../../findings/actions/diplomacy/local-game-deals.md#method) says. At the start of your turn, send player 0 a notification with `NotificationManager.SendNotification` and a `NotificationTypes.USER_DEFINED_` type, as the Black Death scenario does.

   - Check from which Lua state it can be sent, that its text can name the agent, and that it stays until you answer it. The first type expires at the end of the turn.
   - Write a deal from an agent on your turn. On a click, open the leader screen on it, first with `DealManager.ViewPendingDeal`, then with the deal screen's own functions. Accept one deal and refuse one, by hand.
   - Do the same with a peace offer. For a war, check that the notice shows and opens nothing.

   Commit: `docs: test the mod's own notifications in a local game`.
2. **What an AI asked.** Cause requests to each of two agents while the AIs play, as [local-game-wars.md](../../findings/actions/diplomacy/local-game-wars.md#method) says. Try these in order, and stop at the first that gives the statement and its options for both agents:

   - Read `DiplomacyManager.GetSessionInfo` for the open session, with you as the local player.
   - Leave the last agent as the local player while the AIs play, and read `sessions`. Then cause a request to the other agent, and see whether it can be read too.
   - Close the session, and read what `DiplomacyManager.csv` says of it.

   With what was read, close the session, and time how long the round stopped. Check whether the agent can still answer on its next turn, and what the AI does when it gets no answer. Commit: `docs: test reading an AI's request in a local game`.

## Done when

A finding says whether you can open and answer an agent's offer from a notification, whether an agent can learn what an AI asked while the AIs played, and how long such a request stops the round.

## Record

- [findings/actions/diplomacy/local-game-deals.md](../../findings/actions/diplomacy/local-game-deals.md#questions): question 1.
- [findings/actions/diplomacy/local-game-wars.md](../../findings/actions/diplomacy/local-game-wars.md#questions): question 1.
- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md): who makes the notifications, if the mod has to.
