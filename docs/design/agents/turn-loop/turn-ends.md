# Turn ends beside you

How an agent's turn ends when you play beside it. Part of the [turn loop](README.md).

The game ends the turn of the local player only, and in your own game that is you. So the agent players mod holds each agent's end turn. Once you have ended yours, it makes each agent the local player for a moment, sends its end turn, and gives your seat back.

## Order of the switches

`SentientSystems_EndAgentTurns()` in `UI/SentientSystemsAgents_TurnEnds.lua` works out the next switch from the game's state each time it runs:

1. While a person's turn is active, or that of an agent that isn't [done](../../architecture/held-requests.md#agents-that-are-done), it switches to no agent.
2. Otherwise, it switches to the first active agent that is done. It remembers the local player as the seat to go back to.
3. When the agent is the local player, the mod opens the [requests that wait for it](#waiting-requests), one at a time. Then it sends the agent's other [held requests](../../architecture/held-requests.md), and its end turn last.
4. When the agent's turn is over or the agent is defeated, it starts again from the first rule.
5. With no agent to switch to, it switches back to your seat.

The rules cover every [turn style](../slot-type/game-modes.md#turn-styles). One at a time, an agent's turn begins only when the last one ends, so your seat comes back while that agent thinks. An agent at war with you in a dynamic game plays after the others, in the same way.

## Waiting requests

An AI's request, or a deal from you or another agent, waits as a `NOTIFICATION_DIPLOMACY_SESSION` in the agent's list.

`SentientSystems_AnswerRequests(playerID)` in `UI/SentientSystemsAgents_WaitingRequests.lua` runs on each batch of game events while the agent has the seat. It returns true while the end turn must wait:

1. While a session from another player is open, it waits. The [answer turn](answer-turns.md) closes it.
2. If not, `FindNextRequest` picks the next request in the list, and `Activate(true)` opens it. A dismissed one has already opened.
3. It waits up to 10 batches for the session, which [opens within two](../../../findings/actions/diplomacy/opening-requests.md#when-a-session-opens). Then it goes on to the next request.

It tries each request once until the game loads again, since a withdrawn deal [opens nothing and stays on the list](../../../findings/actions/diplomacy/opening-requests.md#when-nothing-waits-for-an-answer).

An open request needs someone to answer it, so the mod opens one only while a run or an MCP client [claims the seat](../../architecture/agent-players.md#seat-claim):

- **With no claim,** the requests stay on the list for a later turn, and the round goes on.
- **When the claim ends while one is open,** the mod closes it with no answer, through core's [`closeSessions`](../../core/mod/actions/deals.md#close-sessions). The others stay on the list.

Core adds `isSeatClaimed`, `findSessionFromOther`, and `closeSessions` to the [shared table](../../architecture/agent-players.md#player-list) for this.

## What starts them

- **Each batch of game events.** `Events.GameCoreEventPublishComplete` follows the end of a turn, a defeat, and a turn that begins again.
- **An agent's end turn.** One that comes after yours sends the game nothing, so no event has to follow. The hold itself runs the rules.
- **`Events.LocalPlayerChanged`.** It says that a switch is done. The game changes the local player only after the call that asks for it, and an end turn sent before then would end the wrong turn.

## A turn that begins again

An order can make a turn that is over [begin again](../../../findings/tuner/turns/early-turn-end.md#orders-after-the-end), and the round then waits for that player. `SentientSystems_EndTurnAgain(playerID, isFirstTime)` runs on `Events.PlayerTurnActivated`, which passes `isFirstTime` as false for such a turn. What the mod does depends on whose turn it is:

- **The agent in the seat.** It sends a second end turn at once.
- **An agent whose seat it has left.** It sends nothing. That agent is done and active once more, so the rules above switch to it again.
- **You.** It ends your turn again when an agent's action began it, as [your turn](#your-turn) says. While the switches go on, it first switches back to your seat. Then the rules go on with the agents that are left.

### Your turn

An agent beside you can act after you end your turn, and each of its orders can begin your turn again. The game also does so when you cancel your end turn, and when [a queued move of yours stops short](../../../findings/actions/end-turn.md#with-a-queued-move-that-stops-short). The events are the same, so the mod ends your turn again only when all of these are true:

- **It began before in the same round.** The first time is a new turn or a [World Congress session](#a-world-congress-session).
- **An agent has acted since your last end turn.** Core calls `noteAction` in the [shared table](../../architecture/held-requests.md) before each action. One action ends your turn again once at most.
- **You didn't cancel.** A cancel counts until your turn begins again, even when an agent acts beside it.
- **No move of yours stopped short.** The mod notes where each of your units is going when you end your turn. A unit stopped short when its queued move is gone, it isn't there, and it has moves left. Your turn then stays active, even when an agent acts at that moment.

The mod sees your end turn and your cancel in the turn panel. `UI/SentientSystemsAgents_ActionPanel.lua` replaces the game's `ActionPanel` script in games from the lobby. It includes the script it replaces, and tells the mod's UI script of both requests before it sends them.

During a switch, the panel sends neither. It [shows your turn](../cover-and-spectator.md#your-panels), but a request would act for the agent in the seat.

## A World Congress session

A session [meets inside the game turn](../../../findings/actions/human-seat-choices.md#votes-in-a-session). Once the last turn is over, every human player's turn begins again with the same turn number, so that each can vote. The game reports it as it does a turn that begins again.

So the mod counts rounds, not game turns. `SentientSystems_GetRound()` in `UI/SentientSystemsAgents_HeldRequests.lua` names the game turn, and the session once one has opened in it. An agent is done with one round only:

- **Your seat comes back, with your turn active.** The mod sends no second end turn, for you or for an agent.
- **Each agent gets a new turn signal.** Its vote holds its next end turn, and the rules above end the round.

## The local seat

`SentientSystems_SwitchSeat(playerID, viewerID)` in `UI/SentientSystemsAgents_Seats.lua` makes a switch:

1. It calls `moveSeat`, which `Scripts/SentientSystemsAgents_Gameplay.lua` shares in `ExposedMembers.SentientSystemsAgents`. Only a gameplay script [can move the seat](../../../findings/lua/computer-slots/kept-view.md#what-we-know-now).
2. `moveSeat` makes the player the local one, then sets the local observer back to the [viewer](../cover-and-spectator.md#the-viewer), so your fog of war and minimap stay up. It shares the viewer as `viewerID` in the same table. Before the first switch there is none, and the local player is the viewer.
3. In the same call, `SentientSystems_SwitchSeat` sets every other seat that the lobby marked back to a human one. The game [gives the seat that a switch leaves to the native AI](../../../findings/tuner/human-seats.md#what-we-know-now), which would play that turn at once.

It leaves a defeated player's seat alone.

The game moves the camera to the new local player's capital at each switch. So `UI/SentientSystemsAgents_Camera.lua` reads the camera's position right before the switch, and sets it again on `Events.LocalPlayerChanged`, before the next switch starts.

### Seats in a local game

A [local game](../slot-type/game-modes.md#local) starts and loads with one human, and the native AI has every other seat. The [lobby's marks](../slot-type/agent-option.md) survive, so the mod sets the seats from them each time.

`SentientSystemsAgents_UI.lua` calls `SentientSystems_MakeSeatsHuman()` as it loads. It makes every marked seat but yours human, and leaves a defeated player's alone.

## Decisions

| Decision | Reason |
| --- | --- |
| The next switch comes from the game's state, not from a list made when you end your turn | A list is wrong once a turn begins after it was made, begins again, or ends by a defeat |
| An agent's requests open before anything of its own goes out | Its own deal would [hide one that waits](../deals-and-wars.md#offers-that-cross), and its end turn would end its time in the seat |
| Which request to open next is a function of its own | Phase 6 lets the agent [leave one for a later turn](../../../roadmap/phase-6/README.md#game-support), which only changes that choice |
| No request opens with no run or MCP client | The round would wait for good. A request that waits [costs the agent nothing](../../../findings/dll/ai-requests/waiting.md#what-a-waiting-request-costs) in the tests |
| The mod closes an open request itself when the claim ends | One that it opened just before a run stops shows its session only after the bridge has closed the others |
| One handler runs on each batch of game events, not one for each kind of event | In two tests, [the event for a turn's end never came](../../../findings/tuner/turns/turn-styles.md#results), and the round stopped. Any later batch now moves the round on |
| A second end turn goes out only on `Events.PlayerTurnActivated`, not after a wait | A second end turn in the same turn [can skip a turn](../../../findings/actions/end-turn.md#ending-the-turn) |
| The mod asks whether an agent acted since your end turn, not how long ago | Requests reach the game in the order they were sent, so an earlier action can't begin your turn again. A time limit would end a turn that you cancelled, or miss a slow order |
| Your turn is ended again only after an agent's action, not each time you didn't cancel | The game begins your turn again for a unit that needs orders. That unit would stop each end turn, and the mod would end your turn without end |
| The mod looks at your units for a move that stopped short, not only at whether an agent acted | An agent can act in the 0.2 s before the game begins your turn again for the unit. The mod would end your turn, and the unit would stand still with no word to you |
| The mod replaces the turn panel's script | Only the panel's request [tells your cancel from an agent's order](../../../findings/tuner/turns/reopened-turns.md#your-cancel-and-an-agents-order). Another mod that replaces the same script may not work beside it |
| An agent is done with a round, not with a game turn | By turn number alone, the mod ended every turn of a session before anyone could vote, yours too |
| Your seat comes back while an agent still plays | You see your own screen while you wait. Late in a game, the extra switch costs [a pause of some seconds](../../../findings/tuner/turns/late-turn-ends.md#what-we-know-now) |
| The gameplay script has a table of its own, not core's shared one | Core's gameplay script makes the shared table on each load. If it loaded after this mod's gameplay script, it would erase the function |
| The camera's position is read right before each switch, not when you end your turn | You can move the camera while an agent still thinks. An older position would take you back from where you look |
| A local game's seats are set as the script loads, not when the loading screen closes | After a load, the agents' turns [are already active](../../../findings/tuner/local-human-seats.md#from-a-hosted-games-setup), and the native AI has their seats until the mod sets them |
| A switch sets back every marked seat, not only the one it leaves | A seat that was lost in an earlier switch comes back too |
