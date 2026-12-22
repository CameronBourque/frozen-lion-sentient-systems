# War and AI requests in human seats

Test whether an agent in a human seat can declare war, make peace, and answer an AI. Part of [phase 4](README.md).

An agent's war on a major civ, and its peace with one, need the agent as the local player. See [human-seat-wars.md](../../findings/actions/diplomacy/human-seat-wars.md#what-we-know-now).

## Tasks

1. **War.** Declare war from an agent on an AI, a city-state, another agent, and you. Do it with you as the local player, then with the agent as the local player. Check that no session is open before each try, because an open one cancels the war. Commit: `docs: test war from a human seat`.
2. **Peace.** Propose peace from an agent to the same players, in the same two ways. The game refuses peace for 8 turns after a war. Commit: `docs: test peace from a human seat`.
3. **AIs and agents.** Put an agent's troops next to an AI's borders, as [computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md#method) does. Check where the AI's warning goes, and whether the agent can answer it. Commit: `docs: test an AI's request to an agent in a human seat`.

## Done when

A finding says when in the turn an agent's war and peace act, and where an AI's request to an agent goes.

## Record

- [findings/actions/diplomacy/human-seat-wars.md](../../findings/actions/diplomacy/human-seat-wars.md): war and peace from an agent.
- [findings/actions/diplomacy/computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md): how an AI's request reaches a human seat.
