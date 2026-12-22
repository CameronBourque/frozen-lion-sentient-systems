# Your screen in human seats

Test what you see of an agent that plays a human seat, during the round and during the switch. Part of [phase 4](README.md).

You stay the local player for the whole round, apart from the switch that ends the agents' turns. This step decides whether the cover card is needed.

## Tasks

1. **During the round.** Finish a tech, build a wonder, and find a natural wonder for an agent while you're the local player. Check that no popup, notification, or camera move of the agent's shows on your screen. Commit: `docs: test what shows of an agent in a human seat`.
2. **During the switch.** Record the screen while the agents' turns end. Check the fog of war, the panels, the city banners, and the selected unit, and whether any of them stays wrong on your next turn. Commit: `docs: test your screen while agents end their turns`.

If an agent's view shows during the switch, try the second call and the override in [own-panels.md](../../findings/lua/computer-slots/own-panels.md#what-we-know-now).

## Done when

A finding lists what you see of an agent during the round and during the switch.

## Record

- [findings/tuner/human-seats.md](../../findings/tuner/human-seats.md#questions): question 4.
- [design/agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md#cover-card): whether the cover card is still needed, and when.
