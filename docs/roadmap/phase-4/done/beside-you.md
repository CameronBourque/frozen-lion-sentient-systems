# Phase 4: agents beside you

The done steps of [phase 4](../README.md) that let agents take their turns beside you. Part of the [done steps](README.md).

## Held requests

Pull request: feat: hold an agent's requests until its switch.

While you're the local player, core passes an agent's end turn, concert, and peace with a major civ to the agent players mod. That mod keeps them until the switch to the agent, and sends them with the end turn last. A war begins at once.

The checks ran on Windows on 2026-12-29, with the switches made through the tuner.

- **Hold.** Two agents' peace offers, a concert, and their end turns returned `held: true`. Your turn stayed active until you ended it.
- **Send.** After each switch, one call sent all of that agent's requests. AI 4 accepted peace, AI 5 refused it, the concert played, and both turns ended. The next turn began with every seat human.
- **Peace, then another request.** The first check lost a concert sent right after a peace. A second check, with the fix, passed.
- **Votes.** Both agents voted in one World Congress session, and it closed.
- **Installed mod.** In a new hosted game, it held and sent both agents' end turns. In the saves, which are older than the mod, its script ran through the tuner.
- **Not tested.** A held peace or concert with the installed mod, and any hold in a local game.

Where the results live:

- The rules are in [design/architecture.md](../../../design/architecture.md#held-requests).
- How an action is held is in [design/core/mod/actions/README.md](../../../design/core/mod/actions/README.md#results), and the held end turn and peace are in [turn.md](../../../design/core/mod/actions/turn.md) and [deals.md](../../../design/core/mod/actions/deals.md#propose-peace).
- What happens when the requests go out is in [findings/actions/held-requests.md](../../../findings/actions/held-requests.md), and the war operation is in [human-seat-wars.md](../../../findings/actions/diplomacy/human-seat-wars.md#war).
