# Console key line

Show only the keys that act in the run's phase, so the key line never offers a key that does nothing. Part of [phase 3](README.md).

## Tasks

1. **Keys for the phase.** A key's label in the table in `src/control/console.ts` gives no label in a phase where its press does nothing, so the key line leaves the key out. The key still reads, and its press still does nothing there.

   The key line shows these keys in each phase:

   - `setup` and `idle`: `s`, `l`, Enter, and `q`,
   - `running`: `x`, Space as **Pause**, `l`, Enter, and `q`,
   - `paused`: `x`, Space as **Resume**, `l`, Enter, and `q`,
   - `stopping`: `l`, Enter, and `q`.

   Commit: `feat(core): show only the keys that act in the run's phase`.

## Done when

Tests cover the key line in each phase. In a running game, the key line shows `[s] Start` only while no run plays, and `[x] Stop` only while a run plays or is paused.

## Record

The key line in each phase, and a Decisions row: [console.md](../../design/core/bridge-window/console.md#status-line-and-keys).
