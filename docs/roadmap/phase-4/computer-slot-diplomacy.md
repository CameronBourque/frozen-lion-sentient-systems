# Computer slot diplomacy

Test what an AI sends to a computer player in place of a leader screen, so an agent in a computer slot can learn and answer it. Part of [phase 4](README.md).

This is question 5 of the [computer slot test](../../design/agents/slot-type.md#computer-slot-test), and [findings/actions/diplomacy/between-ais.md](../../findings/actions/diplomacy/between-ais.md) answers what two AIs open with each other.

## Tasks

1. **Sessions between AIs.** Log `Events.DiplomacyStatement` and the open sessions over several turns of a game with three AIs that have met. Check whether two AIs open sessions, and whether a session stays open. Commit: `docs: test diplomacy sessions between two AIs`.
2. **Requests to a computer slot.** Make an AI ask a held-back computer player for a promise or a deal. Record how the request arrives, and how the player can answer it. Commit: `docs: test AI requests to a computer slot`.

## Done when

The findings say what a native AI gets from another AI, and how an agent in a computer slot would get and answer the same.

## Record

- [findings/actions/diplomacy/between-ais.md](../../findings/actions/diplomacy/between-ais.md#what-we-know-now): what two AIs open with each other.
- [findings/actions/diplomacy/computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md): how a request reaches a computer player.
- [design/core/mod/state.md](../../design/core/mod/state.md): note what the diplomacy section needs for a computer slot.
