# Turn ends beside you

How an agent's turn ends when you play beside it. Part of the [turn loop](README.md).

The game ends the turn of the local player only, and in your own game that is you. So the agent players mod holds each agent's end turn. Once you have ended yours, it makes each agent the local player for a moment, sends its end turn, and gives your seat back.

## Order of the switches

`SentientSystems_EndAgentTurns()` in `UI/SentientSystemsAgents_TurnEnds.lua` works out the next switch from the game's state each time it runs:

1. While a person's turn is active, or that of an agent that isn't [done](../../architecture.md#agents-that-are-done), it switches to no agent.
2. Otherwise, it switches to the first active agent that is done. It remembers the local player as the seat to go back to.
3. When the agent is the local player, the mod sends its other [held requests](../../architecture.md#held-requests), then its end turn.
4. When the agent's turn is over or the agent is defeated, it starts again from the first rule.
5. With no agent to switch to, it switches back to your seat.

The rules cover every [turn style](../slot-type/game-modes.md#turn-styles). One at a time, an agent's turn begins only when the last one ends, so your seat comes back while that agent thinks. An agent at war with you in a dynamic game plays after the others, in the same way.

## What starts them

- **Each batch of game events.** `Events.GameCoreEventPublishComplete` follows the end of a turn, a defeat, and a turn that begins again.
- **An agent's end turn.** One that comes after yours sends the game nothing, so no event has to follow. The hold itself runs the rules.
- **`Events.LocalPlayerChanged`.** It says that a switch is done. The game changes the local player only after the call that asks for it, and an end turn sent before then would end the wrong turn.

## A turn that begins again

An order can make a turn that is over [begin again](../../../findings/tuner/early-turn-end.md#orders-after-the-end), and the round then waits for that player. `SentientSystems_EndTurnAgain(playerID, isFirstTime)` runs on `Events.PlayerTurnActivated`, which passes `isFirstTime` as false for such a turn. What the mod does depends on whose turn it is:

- **The agent in the seat.** It sends a second end turn at once.
- **An agent whose seat it has left.** It sends nothing. That agent is done and active once more, so the rules above switch to it again.
- **You, while the switches go on.** It switches back to your seat and ends your turn there. Then the rules go on with the agents that are left.
- **You, with no switch going on.** It leaves your turn alone, because you may have cancelled your end turn yourself.

## A World Congress session

A session [meets inside the game turn](../../../findings/actions/human-seat-choices.md#votes-in-a-session). Once the last turn is over, every human player's turn begins again with the same turn number, so that each can vote. The game reports it as it does a turn that begins again.

So the mod counts rounds, not game turns. `SentientSystems_GetRound()` in `UI/SentientSystemsAgents_HeldRequests.lua` names the game turn, and the session once one has opened in it. An agent is done with one round only:

- **Your seat comes back, with your turn active.** The mod sends no second end turn, for you or for an agent.
- **Each agent gets a new turn signal.** Its vote holds its next end turn, and the rules above end the round.

## The local seat

`SentientSystems_SwitchSeat(playerID)` in `UI/SentientSystemsAgents_Seats.lua` makes a switch:

1. It calls `setLocalPlayer`, which `Scripts/SentientSystemsAgents_Gameplay.lua` shares in `ExposedMembers.SentientSystemsAgents`. Only a gameplay script [can move the seat](../../../findings/lua/computer-slots/kept-view.md#what-we-know-now).
2. In the same call, it sets every other seat that the lobby marked back to a human one. The game [gives the seat that a switch leaves to the native AI](../../../findings/tuner/human-seats.md#what-we-know-now), which would play that turn at once.

It leaves a defeated player's seat alone.

## Decisions

| Decision | Reason |
| --- | --- |
| The next switch comes from the game's state, not from a list made when you end your turn | A list is wrong once a turn begins after it was made, begins again, or ends by a defeat |
| One handler runs on each batch of game events, not one for each kind of event | In two tests, [the event for a turn's end never came](../../../findings/tuner/turn-styles.md#results), and the round stopped. Any later batch now moves the round on |
| A second end turn goes out only on `Events.PlayerTurnActivated`, not after a wait | A second end turn in the same turn [can skip a turn](../../../findings/actions/end-turn.md#ending-the-turn) |
| An agent is done with a round, not with a game turn | By turn number alone, the mod ended every turn of a session before anyone could vote, yours too |
| Your seat comes back while an agent still plays | You see your own screen while you wait. Late in a game, the extra switch costs [a pause of some seconds](../../../findings/tuner/late-turn-ends.md#what-we-know-now) |
| The gameplay script has a table of its own, not core's shared one | Core makes its table again each time its UI script loads, which would erase the function |
| A switch sets back every marked seat, not only the one it leaves | A seat that was lost in an earlier switch comes back too |
