# Deals in a local game

Answer an agent's deals on the game's own screens, and hear of its wars. Part of [phase 4](README.md).

The design is in [deals-and-wars.md](../../design/agents/deals-and-wars.md#in-a-local-game). The patches in [local-game-notices.md](../../findings/actions/diplomacy/local-game-notices.md#method) were set from the tuner, so each task first finds how a mod's file can make them.

## Tasks

1. **Deal screen.** Make `DiplomacyDealView` read an agent's player configuration, so that you can refuse its deal and accept its gift. The screen loads every imported file whose name starts with `DiplomacyDealView_`.

   Click the notification of an agent's deal, which no test has done with the DLL. Commit: `feat(agents): answer an agent's deal in a local game`.
2. **War notice.** Check that an agent's war [begins with no switch](../../findings/actions/diplomacy/local-game-wars.md#questions). Send you a notification when an agent declares war, and ignore a click on it. `NotificationPanel` loads extra files the same way. Commit: `feat(agents): tell you of an agent's war in a local game`.

## Done when

In a local game, you accept a gift, refuse a deal, and accept a peace from an agent, each from its notification. Its war on you shows once, with the agent's name, and a hosted game shows no second notice.

## Record

- [findings/actions/diplomacy/local-game-notices.md](../../findings/actions/diplomacy/local-game-notices.md#questions): whether the patches work from a mod's files.
- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md#in-a-local-game): the screen and the notice as built.
