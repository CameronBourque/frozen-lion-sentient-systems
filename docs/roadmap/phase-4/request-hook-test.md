# Request hook test

Test whether a hook can stop an AI's request from holding a local game's round, and keep the request for the agent. Part of [phase 4](README.md).

It uses the DLL from the [DLL loader test](done/dll.md#dll-loader-test), whose source is in `tmp/dll-loader/`. Write any code added to it ourselves, as [architecture.md](../../design/architecture.md#decisions) says.

The problem it tries to fix is in [local-game-wars.md](../../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play).

## Tasks

1. **The round goes on.** For a request to an agent, make the check at `0x18705e` in [hook.md](../../findings/dll/ai-requests/hook.md#why-the-round-stops) true, so that the game sends its own notification and closes the session, as it does in a hosted game.

   For an AI's deal, make the three checks at [a turn's end](../../findings/dll/ai-requests/hook.md#why-the-round-stops) true too, unless you have a request open.

   Load the turn 96 save as [local-game-wars.md](../../findings/actions/diplomacy/local-game-wars.md#method) says, with you as the local player. Check that player 3's deal to player 2 no longer stops the round, and that your own requests still open. Play five rounds.

   Commit: `docs: test notifications for an AI's request to an agent`.
2. **Nothing is lost or counted as a no.** Read each AI's opinion of the agent, and the reasons for it, before and after a refused request and an unanswered one. Compare them with the same request to you. Save with notifications waiting, load the save, and list them.

   Record the results in [waiting.md](../../findings/dll/ai-requests/waiting.md#what-a-waiting-request-costs). Commit: `docs: test what a refused or waiting request costs an agent`.
3. **The agent answers later.** On the agent's turn, open the notification and answer it, as [human-seat-requests.md](../../findings/actions/diplomacy/human-seat-requests.md#method) does. Accept one deal, refuse one, and answer one warning. Then open a request that no longer applies, such as a deal the AI can't pay for.

   Open one more after a reload. If the notifications can't be opened, keep the requests in the DLL and give them to the core mod's Lua, which saves them with the game.

   Commit: `docs: test an AI's request held for the agent's turn`.
4. **Lost requests come again.** For a request that [the game refuses and doesn't send again](../../findings/dll/ai-requests/waiting.md#a-request-the-game-refuses), hold it in the hook. Send it once the pair's session closes, and check that it becomes a notification. Drop it if it was a deal that is no longer pending.

   Leave the refused agenda comments to the game, so that none comes twice. Also keep a notification that [a newer one replaces](../../findings/dll/ai-requests/waiting.md#what-a-notification-keeps), so that the agent can answer both.

   Record the results in [keeping.md](../../findings/dll/ai-requests/keeping.md). Commit: `docs: test sending a lost request again`.
5. **Deals between human players.** Find why [a deal sent the normal way](../../findings/actions/diplomacy/local-game-deals.md#a-deal-sent-the-normal-way) stays with its sender, and why the sender's turn begins again.

   Start with the check at `0x5c861` in [hook.md](../../findings/dll/ai-requests/hook.md#why-the-round-stops). Test whether a hook can deliver it as a hosted game does. Record the results in [human-deals.md](../../findings/dll/human-deals.md). Commit: `docs: test delivering a deal between human players`.

If task 1 fails, stop here, and choose the game mode without the DLL.

## Done when

The finding says whether a local game's round goes on after an AI's request to an agent, whether a refused or waiting request costs the agent anything, whether the agent can answer it on its own turn, and whether a hook can deliver a deal between human players.

## Record

- [findings/dll/ai-requests/](../../findings/dll/ai-requests/README.md) and [human-deals.md](../../findings/dll/human-deals.md): the method and results.
- [local-game-wars.md](../../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play): what frees the round.
- [deals-and-wars.md](../../design/agents/deals-and-wars.md): what the core mod does with a held request.
