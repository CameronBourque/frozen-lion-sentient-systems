# Choose the game mode

Choose the game mode for you and several agents, from the tests before it. Part of [phase 4](README.md).

## Tasks

1. **Game mode.** In [slot-type.md](../../design/agents/slot-type.md#game-modes), fill in the game mode for each mix of players, and add the decision and its reason.

   Weigh agents in human seats, in a hosted game and in [a local game](../../findings/tuner/local-human-seats.md) from [a lobby of the mod's own](../../findings/lua/front-end/own-lobby.md), against agents in computer slots of a single-player game.

   Choose the local game if its tests pass, because it needs no connection. A hosted game then waits for online multiplayer.

   Use the results of [deals between held-back players](../../findings/actions/diplomacy/between-held-back-players.md), [two people in single player](../../findings/lua/computer-slots/second-person.md), [agents in human seats](../../findings/tuner/human-seats.md), [their turn ends late in a game](../../findings/tuner/late-turn-ends.md), [who can find a hosted game](../../findings/tuner/hosted-game-search.md), [offline hosting](../../findings/tuner/offline-hosting.md), and the human seat tests.

   From a local game, use the results of [deals](../../findings/actions/diplomacy/local-game-deals.md), [wars and AI requests](../../findings/actions/diplomacy/local-game-wars.md), the [notices](../../findings/actions/diplomacy/local-game-notices.md), and the [long local game](done/local-game.md#long-local-game).

   Weigh the pause at each late switch, which both agents in human seats and agents in computer slots have. Say how your panels stay hidden or covered without the [panels override](../../findings/lua/computer-slots/stall-cause.md#which-fix-it-comes-with).

   Weigh that a local game needs a DLL of our own. Without it, [an AI's deal](../../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play) to an agent stops the round for good. Agents in computer slots while the AIs play avoid it, and the native AI then acts for them.

   With the DLL, [the round went on](../../findings/dll/ai-requests/hook.md#a-hook-that-lets-the-round-go-on), and [deals between human players](../../findings/dll/human-deals.md) arrived. Both passed on Windows on 2026-12-23. For what a DLL costs, see the DLL risk in [risks.md](../../risks.md), and [the other DLL mods](../../findings/dll/other-mods.md) it can and can't work beside.

   Commit: `docs: choose the game mode for you and several agents`.
2. **Risks.** In [risks.md](../../risks.md), settle the hotseat risks, and add any risk the tests found. Commit: `docs: update the risks from the computer slot tests`.

If the tests show that an agent can play neither a human seat nor a computer slot, or that a deal between two agents can't be settled, stop here, and plan the rest of the phase again from the fallbacks in [risks.md](../../risks.md).

## Done when

[slot-type.md](../../design/agents/slot-type.md) has no open game mode, and [risks.md](../../risks.md) has no open hotseat risk.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md): the game mode.
- [risks.md](../../risks.md): the settled and new risks.
