# Native AI held back

Hold back the native AI for each agent player in a computer slot, so it doesn't move the agent's units and cities. Part of [phase 4](README.md).

The way, and the reload that drops it, are in [findings/lua/computer-slots/hold-back.md](../../findings/lua/computer-slots/hold-back.md#what-we-know-now).

## Tasks

1. **Hold back.** When a game starts or loads, hold back the native AI for each agent player in a computer slot. Commit: `feat(core): hold back the native AI for agent players`.
2. **Check.** Over five turns with one agent in a computer slot, check that only the agent's requests move its units and change its cities. Commit: `docs: record the held-back native AI`.

## Done when

An agent player's units and cities change only through the agent's actions, before and after a reload.

## Record

- `docs/findings/lua/computer-slots/hold-back.md`: the five-turn check.
- [design/agents/slot-type.md](../../design/agents/slot-type.md): how the native AI is held back.
