# Phase 4: human seat steps

The done steps of [phase 4](../README.md) that test you and agents as human players of one game.

## Player apart from the view

Pull request: docs: test the player apart from the view.

It found that the human player can move to an agent while the map stays with you, and that a game hosted with `SERVER_TYPE_STEAM` holds several human players with the tuner open.

- **The map stays.** `SetLocalPlayerAndObserver`, then `SetLocalObserverTo(0)`, keep the fog of war and the minimap with player 0. The panels follow the agent, unless each UI state gets an override.
- **What is still wrong with it.** A city banner stretches across the map late in a game, and the notification arrows fail.
- **Late game.** Four scripted runs of turns 96 to 110 didn't stall. Keeping the view cost about 2.5 s more each round than the plain switch.
- **Hosting.** Hotseat, LAN, and Internet games close the tuner. `SERVER_TYPE_STEAM`, which no menu button opens, keeps it open.
- **Agents in human seats.** Most orders act for an agent while you're the local player. After you end your turn, two agents' turns ended in about 0.25 s, with every seat human on the next turn.
- **The plan.** The next steps test agents in human seats, before the game mode is chosen.

Where the results live:

- The switch that keeps the view is in [findings/lua/computer-slots/kept-view.md](../../../findings/lua/computer-slots/kept-view.md), and the override in [own-panels.md](../../../findings/lua/computer-slots/own-panels.md).
- The late-game runs are in [findings/lua/computer-slots/switch-stalls.md](../../../findings/lua/computer-slots/switch-stalls.md#results), and the stall risk is in [risks/games.md](../../../risks/games.md).
- The hosting tries are in [findings/tuner/multiplayer.md](../../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans).
- The turn end, the orders, and the deals of an agent in a human seat are in [findings/tuner/human-seats.md](../../../findings/tuner/human-seats.md).
- What the switch means for the cover card is in [design/agents/cover-and-spectator.md](../../../design/agents/cover-and-spectator.md#cover-card).

## Saves in human seats

Pull request: docs: test saves with agents in human seats.

It found that a game with agents in human seats loads with its seats, its marks, and the tuner, from the tuner and from the game's own load screen.

- **The game mode matters.** The seats stay human when the game mode is `INTERNET` before the load. After single-player defaults, each agent became a computer player.
- **After a load.** Three rounds ran with every seat human, from a manual save and from an autosave.
- **The game's menus.** No button in the game loads the save with the tuner open. The load screen does it once the game mode and the server type are set for it.

The results are in [findings/tuner/human-seat-saves.md](../../../findings/tuner/human-seat-saves.md).

## Long games in human seats

Pull request: docs: test long games with agents in human seats.

It found that agents in human seats keep their seats late in a game, and that ending their turns pauses the game for many seconds each round.

- **The late save.** The single-player turn 96 save loaded with agents in human seats, and saved as a multiplayer save that keeps them.
- **The pause.** Ending the agents' turns took about 14 s a round for two agents and 23 s for four. With no switch, nothing paused for more than 1 s.
- **No stall and no lost seat.** No scripted round from turn 96 to turn 110 stalled for minutes or lost a seat to the native AI. The stall risk stays open, because no person played those rounds.
- **Turns that begin again.** An agent's turn sometimes began again after a switch. A second end turn fixed it, except on turn 110, where the turn had already ended once and the test ended it by hand.

Where the results live:

- The times, and what can hold a round, are in [findings/tuner/turns/late-turn-ends.md](../../../findings/tuner/turns/late-turn-ends.md).
- How to turn a single-player save into one with human seats is in [findings/tuner/human-seat-saves.md](../../../findings/tuner/human-seat-saves.md#from-a-single-player-save).
- The script that ends the agents' turns is in [findings/tuner/human-seats.md](../../../findings/tuner/human-seats.md#method), and the stall risk is in [risks/games.md](../../../risks/games.md).

## Deals in human seats

Pull request: docs: test deals between human seats.

It found that you and an agent, and two agents, can send, accept, and refuse deals in human seats.

- **Sending.** You send during your turn. An agent has to be the local player to send, during your turn or after it.
- **Answering.** Each player answers as the local player, and a deal stays pending into the next turn. You answer from the game's own notification and leader screen.
- **The native AI.** A switch turns the player it leaves into a computer player, whose native AI accepts deals. Setting the slot back to human before the send stops that.
- **Your screen.** The leader screen opens during an agent's deals, unless the diplomacy views get an override.
- **Still open.** The game froze and crashed twice while a leader screen for you was open and an agent was the local player.

Where the results live:

- The deals, the override, and the crashes are in [findings/actions/diplomacy/between-human-seats.md](../../../findings/actions/diplomacy/between-human-seats.md).
- What setting the slot back does to seats and turns is in [findings/tuner/human-seats.md](../../../findings/tuner/human-seats.md#what-we-know-now).
- The online account that hosting needs is in [findings/tuner/multiplayer.md](../../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans).

## War and AI requests in human seats

Pull request: docs: test war and AI requests in human seats.

It found that an agent in a human seat can declare war, make peace, and answer an AI, as the local player.

- **War and peace.** Both act for an agent only while it is the local player, during your turn or after it. With a city-state, both act with no switch.
- **Who answers a peace.** An AI answers at once. You and another agent get a pending deal, which waits into the next turn.
- **AI requests.** An AI's warning or deal becomes a notification for the agent, which can open and answer it on that turn or the next. The agent's state doesn't show a waiting warning.
- **The switch.** The slot of the player a switch leaves can be set back to human in the same call, so its native AI didn't act.

Where the results live:

- War and peace are in [findings/actions/diplomacy/human-seat-wars.md](../../../findings/actions/diplomacy/human-seat-wars.md).
- The AI requests are in [findings/actions/diplomacy/human-seat-requests.md](../../../findings/actions/diplomacy/human-seat-requests.md).
- The one-call switch is in [findings/tuner/human-seats.md](../../../findings/tuner/human-seats.md#method).

## Empire choices in human seats

Pull request: docs: test empire choices in human seats.

It found that policies, the unlock, the government, envoys, and World Congress votes act for an agent at any time in the turn, with no switch.

- **The congress.** A session meets inside the turn, gives every human player an active turn again, and holds the round until each one ends.
- **Two faults in the vote action.** An agent's vote ended your turn while you were the local player, and a second agent's vote was refused. [Held requests](beside-you.md#held-requests) fix both.
- **Favor.** The game takes the sum of every item's cost, not the costliest item's.

Where the results live:

- The choices and the session are in [findings/actions/human-seat-choices.md](../../../findings/actions/human-seat-choices.md).
- The Favor cost is in [findings/actions/world-congress.md](../../../findings/actions/world-congress.md#favor).

## Your screen in human seats

Pull request: docs: test your screen with agents in human seats.

It found that nothing of an agent's shows on your screen during the round, and that four fixes keep the screen yours during the switches.

- **The plain switch.** Your whole screen becomes each agent's, for about 12 s in total late in a game with two agents.
- **The fixes.** Your fog of war, panels, and camera stay with you, and a check hides the agents' unit flags. The pauses remain.
- **During your turn.** The fixes hold for an agent's deal, war, and peace too, but the switch deselects your unit and interrupts you late in a game.
- **The cover card.** A game with one person needs none. It is for games with several people.
- **Deals and wars.** An agent's deals, wars, and peace offers wait until you end your turn, and its offers reach you as notifications on the next one.

Where the results live:

- What shows during the round is in [findings/tuner/your-screen.md](../../../findings/tuner/your-screen.md).
- The switches and the fixes are in [findings/tuner/your-screen-switch.md](../../../findings/tuner/your-screen-switch.md).
- The design is in [cover-and-spectator.md](../../../design/agents/cover-and-spectator.md) and [deals-and-wars.md](../../../design/agents/deals-and-wars.md).

## Agent turn beside yours

Pull request: docs: test an agent's turn beside yours.

It found that an agent can play its turn while you play yours, and that the round waits when you end your turn first.

- **What an agent misses.** Its visibility is stale until the next switch to it, and its concerts do nothing without a switch. The `continents` list is the local player's. The rest of its state, its choices, and its other events were right.
- **The visibility fix.** A gameplay script of the core mod's own has the right tiles, and shares them with the UI script.
- **Your turn opens again.** Each order that an agent gives after you end your turn makes your turn active again. Ending it again at once worked.
- **The plan.** [Agent visibility](beside-you.md#agent-visibility) and [agent orders beside you](beside-you.md#agent-orders-beside-you) build the fixes.

Where the results live:

- The state, the visibility, and the events are in [findings/tuner/agent-reads.md](../../../findings/tuner/agent-reads.md).
- The order of the turn ends is in [findings/tuner/turns/early-turn-end.md](../../../findings/tuner/turns/early-turn-end.md).
- The `continents` list is in [findings/state/continents.md](../../../findings/state/continents.md#the-state).
