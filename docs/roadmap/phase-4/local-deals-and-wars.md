# Deals and wars in a local game

Test whether deals, wars, peace, and AI requests work for agents in human seats of a local game. Part of [phase 4](README.md).

They work in a hosted game, where every human player's turn is active together. In a local game the players take their turns one at a time, so a deal can go to a player whose turn isn't active. See [local-human-seats.md](../../findings/tuner/local-human-seats.md#what-we-know-now).

## Tasks

1. **Deals.** Start a local game with two agents, as [local-human-seats.md](../../findings/tuner/local-human-seats.md#method) says. Send a gift of gold from you to an agent, from an agent to you, and between the two agents in both directions, as [between-human-seats.md](../../findings/actions/diplomacy/between-human-seats.md#method) says.

   Accept one and refuse one of each. Check the gold, who answers, whether the deal waits for the receiver's turn, and which screens open for you. Commit: `docs: test deals in a local game`.
2. **Wars and AI requests.** Declare war and propose peace from an agent on its own turn, against an AI, the other agent, and you, as [human-seat-wars.md](../../findings/actions/diplomacy/human-seat-wars.md#method) says.

   Then cause an AI's warning to an agent, as [human-seat-requests.md](../../findings/actions/diplomacy/human-seat-requests.md#method) says. Check where the warning goes, and whether the agent can answer it. Commit: `docs: test wars and AI requests in a local game`.

If a deal between two agents can't be settled, stop before the [long local game](long-local-game.md), and weigh a hosted game again in [choosing the game mode](choose-game-mode.md).

## Done when

A finding says how deals, wars, peace, and AI requests act for an agent in a local game, when in the round each one acts, and what differs from a hosted game.

## Record

- [findings/tuner/local-human-seats.md](../../findings/tuner/local-human-seats.md#questions): question 3.
- [findings/actions/diplomacy/](../../findings/actions/diplomacy/README.md): a new file for deals and wars in a local game, with its index row.
