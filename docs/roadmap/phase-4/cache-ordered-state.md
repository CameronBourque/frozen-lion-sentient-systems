# State ordered for the cache

Order the state so each turn's first call reads the parts that rarely change from the prompt cache. Part of [phase 4](README.md).

The plan and the measured cost are in [prompt.md](../../design/agents/prompt.md#across-turns).

## Tasks

1. **Baseline.** Replay a run of turns from the [MVP gate](../../findings/agent-runs/mvp-gate/README.md) autosaves, and record the tokens each turn's first call reads from the cache. Commit: `docs: measure the prompt cache on the MVP gate autosaves`.
2. **Tile order.** In `modelState` in `src/state/state.ts`, keep tile rows in the order the agent first saw them, with new tiles at the end. Commit: `feat(core): keep tile rows in the order they were seen`.
3. **Turn message order.** In `src/agents/prompt.ts`, put the tiles and the other parts that rarely change before the turn number, the memory, and the decisions. Commit: `feat(core): order the state for the prompt cache`.
4. **Saving.** Replay the same autosaves, and record the change. Commit: `docs: record the prompt cache saving`.

## Done when

Each turn's first call in the replay reads the tiles from the cache, and the finding records the saving.

## Record

- [design/agents/prompt.md](../../design/agents/prompt.md#across-turns): the new order, in place of the plan.
- [findings/agent-runs/mvp-gate/README.md](../../findings/agent-runs/mvp-gate/README.md#pauses): the measured saving.
