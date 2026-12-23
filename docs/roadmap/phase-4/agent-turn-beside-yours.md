# Agent turn beside yours

Test what an agent misses while you're the local player, and what happens when you end your turn before it. Part of [phase 4](README.md).

You and the agents play at the same time, and the agents' turns end after yours. See [human-seats.md](../../findings/tuner/human-seats.md#what-we-know-now).

## Tasks

1. **State, choices, and blockers.** Compare them for an agent while you're the local player with those of the same player as the local player. List what differs. Commit: `docs: test an agent's state outside the local seat`.
2. **Events.** Do the same for the events that the core mod notes for an agent, such as a village reward or a captured unit. Commit: `docs: test an agent's events outside the local seat`.
3. **An early end turn.** End your turn while an agent still plays, and act again before it's done. Check that the round waits, and that nothing of yours is lost. Commit: `docs: test ending your turn before an agent`.

If an agent's view shows during the switch, try the second call and the override in [own-panels.md](../../findings/lua/computer-slots/own-panels.md#what-we-know-now).

## Done when

A finding lists what an agent's state lacks while you're the local player, and says what happens to a round that you end first.

## Record

- [findings/tuner/agent-reads.md](../../findings/tuner/agent-reads.md): what an agent's reads lack, and its events.
- [findings/tuner/early-turn-end.md](../../findings/tuner/early-turn-end.md): a round that you end first.
