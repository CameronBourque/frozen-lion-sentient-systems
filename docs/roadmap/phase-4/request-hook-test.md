# Request hook test

Test whether a hook can stop an AI's request from holding a local game's round, and keep the request for the agent. Part of [phase 4](README.md).

It uses the DLL from the [DLL loader test](dll-loader-test.md). The problem it tries to fix is in [local-game-wars.md](../../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play).

## Tasks

1. **The round goes on.** Add `docs/findings/dll/ai-requests.md*` with this step's questions and a method. In the hook, drop an AI's request to an agent, and clear its pending deal.

   Load the turn 96 save as [local-game-wars.md](../../findings/actions/diplomacy/local-game-wars.md#method) says, with you as the local player. Check that player 3's deal to player 2 no longer stops the round, that `HasPendingDeal` is false, and that your own requests still open. Play five rounds.

   Commit: `docs: test dropping an AI's request to an agent`.
2. **The agent answers later.** Keep each dropped request, with a deal's items, and give the list to the core mod's Lua. On the agent's turn, open the request again and answer it. Accept one deal, refuse one, and answer one warning.

   Commit: `docs: test an AI's request held for the agent's turn`.
3. **Deals between human players.** Find why [a deal sent the normal way](../../findings/actions/diplomacy/local-game-deals.md#a-deal-sent-the-normal-way) stays with its sender, and test whether a hook can deliver it as a hosted game does. Commit: `docs: test delivering a deal between human players`.

If task 1 fails, stop here, and choose the game mode without the DLL.

## Done when

The finding says whether a local game's round goes on after an AI's request to an agent, whether the agent can answer it on its own turn, and whether a hook can deliver a deal between human players.

## Record

- `docs/findings/dll/ai-requests.md*`: the method and results.
- [local-game-wars.md](../../findings/actions/diplomacy/local-game-wars.md#questions): question 1.
- [deals-and-wars.md](../../design/agents/deals-and-wars.md): what the core mod does with a held request.
