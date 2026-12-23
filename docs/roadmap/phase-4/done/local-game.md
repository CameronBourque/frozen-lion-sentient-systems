# Phase 4: local game steps

The done steps of [phase 4](../README.md) that test a local game, where you and the agents take your turns one at a time.

## Deals and wars in a local game

Pull request: docs: test deals and wars in a local game.

It found that deals, wars, and peace work for agents in a local game, and that an AI's request to an agent can stop the round.

- **Deals.** A deal sent the normal way between human players never arrives. One written on its receiver's turn can be accepted and refused, between you and an agent and between two agents.
- **Wars.** An agent's war begins on its own turn, with that agent as the local player.
- **Peace.** An AI or a city-state answers at once. Peace between human players has to be written on the receiver's turn, as a deal does.
- **AI requests on the agent's turn.** The agent reads and answers them.
- **AI requests while the AIs play.** The round stops until the session closes, and the agent can't read the request. A hosted game makes it a notification.
- **Agents in computer slots while the AIs play.** The round doesn't stop, but the native AI makes promises and deals for them.

Where the results live:

- Deals are in [findings/actions/diplomacy/local-game-deals.md](../../../findings/actions/diplomacy/local-game-deals.md).
- Wars, peace, and AI requests are in [findings/actions/diplomacy/local-game-wars.md](../../../findings/actions/diplomacy/local-game-wars.md).

## Notices in a local game

Pull request: docs: test notices in a local game.

It found that the mod can tell you of an agent's offer or war, and that an AI's deal can stop a local game's round for good.

- **Notices to you.** The mod can send the game's own diplomacy notification. A click opens the leader screen, where you accept or refuse a deal or a peace, after three patches to the game's screens.
- **What an AI asked.** Only the local player can read a request that comes while the AIs play. The mod can close any other agent's request at once, and that agent can't answer it later.
- **An AI's deal.** Sent to a human player who isn't the local player, it stays pending whatever the answer, and the AI's turn never ends.

Where the results live:

- Notifications and the leader screen are in [findings/actions/diplomacy/local-game-notices.md](../../../findings/actions/diplomacy/local-game-notices.md).
- AI requests and deals are in [findings/actions/diplomacy/local-game-wars.md](../../../findings/actions/diplomacy/local-game-wars.md#ai-requests-while-the-ais-play).
- What the core mod does with an offer is in [design/agents/deals-and-wars.md](../../../design/agents/deals-and-wars.md#in-a-local-game).
