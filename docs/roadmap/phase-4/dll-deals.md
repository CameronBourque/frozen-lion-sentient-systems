# Deals in the DLL

Deliver the deals between you and agents, and between agents, in a local game. Part of [phase 4](README.md).

## Tasks

1. **Hook.** Add the two hooks to the local game DLL, as in [human-deals.md](../../findings/dll/human-deals.md#the-hook-that-delivers-it). Commit: `feat(agents): deliver deals between human seats in a local game`.
2. **Peace.** Send a peace offer each way between you and an agent, and between two agents. Accept one and refuse one.

   If an offer doesn't arrive, the agent players mod [writes it on the receiver's turn](../../findings/actions/diplomacy/local-game-deals.md#a-deal-written-on-the-receivers-turn), which [deals in a local game](local-game-deals.md) then builds. Commit: `docs: test peace offers through our DLL`.

## Done when

A deal from you, from an agent to you, and between two agents each reach their receiver, before and after a load. The finding says whether a peace offer does.

## Record

- [findings/dll/human-deals.md](../../findings/dll/human-deals.md#questions): the peace offers.
- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md#in-a-local-game): how a peace offer reaches you.
