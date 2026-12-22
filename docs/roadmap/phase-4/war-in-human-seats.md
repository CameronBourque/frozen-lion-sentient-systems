# War and AI requests in human seats

Test whether an agent in a human seat can declare war, make peace, and answer an AI. Part of [phase 4](README.md).

A war declaration from an agent returned `ok` and did nothing while you were the local player. See [human-seats.md](../../findings/tuner/human-seats.md#what-we-know-now).

## Tasks

1. **War and peace.** Declare war and propose peace from an agent, against an AI, another agent, and you. Do it with you as the local player, then during the switch. Commit: `docs: test war and peace from a human seat`.
2. **AIs and agents.** Put an agent's troops next to an AI's borders, as [computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md#method) does. Check where the AI's warning goes, and whether the agent can answer it. Commit: `docs: test an AI's request to an agent in a human seat`.

## Done when

A finding says when in the turn an agent's war and peace act, and where an AI's request to an agent goes.

## Record

- [findings/tuner/human-seats.md](../../findings/tuner/human-seats.md#questions): question 4.
- [findings/actions/diplomacy/computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md): how an AI's request reaches a human seat.
