# Phase 4: your screen beside agents

The done steps of [phase 4](../README.md) that keep your screen yours while agents play. Part of the [done steps](README.md).

## Your own screen

Pull request: feat(agents): keep your screen while agents end their turns.

While the agents' turns end, your fog of war, your camera, and the four panels that are always up stay yours. No agent's unit flag shows under your fog, each switch pauses the game for less time, and the game over screen shows only when the game is over for you.

The checks ran on Windows on 2026-12-30, with a script giving the end turns of two agents.

- **Late rounds.** In 15 hosted rounds from turn 97, with two World Congress sessions, the camera never moved in a recording of 5 frames a second. In the frames checked at each round's switches, the fog of war and the panels were yours. No crash or freeze came.

  The save is older than the mod, so its scripts ran through the tuner.
- **Installed mod.** In small hosted games, it kept the view, the camera, the flags, and the panels by itself. The turn button sent nothing while an agent had the seat.
- **Pause.** The mod's city banner file cut a switch from about 0.6 s to 0.1 s in a new game with 58 added cities.
- **Game over screen.** It stayed down for the defeat of an agent and of a native AI. It showed your defeat, a win of an agent, a native AI, and you, from your side.
- **Known gaps.** An agent's [Great Wall](../../../tech-debt/great-wall-under-fog.md) shows through your fog, and the [notifications](../../../tech-debt/notifications-at-a-switch.md) are the agent's for about 5 s a round late in a game.
- **Not tested.** Late rounds that the installed mod plays by itself, a local game, and the game over screen with several people, which only the automated tests cover.

Where the results live:

- What stays yours, and why, is in [cover-and-spectator.md](../../../design/agents/cover-and-spectator.md#your-own-screen), and the switch is in [turn-ends.md](../../../design/agents/turn-loop/turn-ends.md#the-local-seat).
- What each fix does is in [your-screen-switch.md](../../../findings/tuner/your-screen-switch.md#the-fixes), and the unit flags are in [local-screen.md](../../../findings/tuner/local-screen.md).
- The pause is in [switch-pause.md](../../../findings/lua/computer-slots/switch-pause.md), and the panels are in [own-panels.md](../../../findings/lua/computer-slots/own-panels.md) and [stall-cause.md](../../../findings/lua/computer-slots/stall-cause.md#which-fix-it-comes-with).
- The wall is in [great-wall.md](../../../findings/tuner/great-wall.md), and the end of the game is in [game-end.md](../../../findings/state/victories/game-end.md).
