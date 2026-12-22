# Deals in human seats

Test whether an agent in a human seat can send, accept, and refuse a deal, and which of these need the switch. Part of [phase 4](README.md).

An agent can accept and refuse your deal after your turn. An agent's deal waits for you when your slot is set back to human before the send. See [between-human-seats.md](../../findings/actions/diplomacy/between-human-seats.md#what-we-know-now).

## Tasks

1. **You and an agent.** Send a deal with gold from you to an agent, and one from an agent to you. Accept one and refuse one of each. Check the gold, the screens that open for you, and whether each step needs the agent to be the local player. Commit: `docs: test deals between you and an agent`.
2. **Two agents.** Send the same deals between two agents. Check that no screen opens for you. Commit: `docs: test deals between two agents in human seats`.

## Done when

A finding says how a deal between you and an agent, and between two agents, is sent, accepted, and refused, and when in the turn each one acts.

## Record

- [findings/actions/diplomacy/between-human-seats.md](../../findings/actions/diplomacy/between-human-seats.md#questions): question 3, and the screens that open for you.
