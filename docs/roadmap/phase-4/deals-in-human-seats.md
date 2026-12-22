# Deals in human seats

Test whether an agent in a human seat can send, accept, and refuse a deal, and which of these need the switch. Part of [phase 4](README.md).

A deal from you to an agent waits for the agent. A deal from an agent became pending only while the agent was the local player, and no accept moved any gold yet. See [human-seats.md](../../findings/tuner/human-seats.md#what-we-know-now).

## Tasks

1. **You and an agent.** Send a deal with gold from you to an agent, and one from an agent to you. Accept one and refuse one of each. Check the gold, the screens that open for you, and whether each step needs the agent to be the local player. Commit: `docs: test deals between you and an agent`.
2. **Two agents.** Send the same deals between two agents. Check that no screen opens for you. Commit: `docs: test deals between two agents in human seats`.

## Done when

A finding says how a deal between you and an agent, and between two agents, is sent, accepted, and refused, and when in the turn each one acts.

## Record

- [findings/tuner/human-seats.md](../../findings/tuner/human-seats.md#questions): question 3.
- [findings/actions/diplomacy/](../../findings/actions/diplomacy/README.md): a new file for deals between human seats, with its index row.
