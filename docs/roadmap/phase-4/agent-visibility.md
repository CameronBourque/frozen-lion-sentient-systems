# Agent visibility

Give each agent the tiles that it sees now, while you're the local player. Part of [phase 4](README.md).

The cause, the fix, and the rule for hidden units are in [agent-reads.md](../../findings/tuner/agent-reads.md#visibility).

## Tasks

1. **Gameplay script.** Add the core mod's first gameplay script, which shares `IsVisible` and `IsRevealed` for each player. Commit: `feat(core): add the core mod's gameplay script`.
2. **Reads and checks.** Replace each `PlayersVisibility` read in the state, the choices, and the actions with one helper that asks the gameplay script. For units, use the finding's rule, with its own check for spies. Commit: `fix(core): give agents beside you their own visible tiles`.
3. **Continents.** Build each agent's `continents` list from its own tiles, because the lens's call [answers for the local player](../../findings/state/continents.md#the-state). Commit: `fix(core): list each agent's own continents`.

## Done when

An agent's unit moves while you're the local player, and the agent's next state lists the tiles and units that it uncovered. An attack on one of them goes through. The state shows no spy of another player.

## Record

- [design/core/mod/state.md](../../design/core/mod/state.md): where the visibility comes from.
- [design/core/mod/README.md](../../design/core/mod/README.md#decisions): the gameplay script, and why the mod has one.
- [findings/state/continents.md](../../findings/state/continents.md#the-state): the list as fixed.
