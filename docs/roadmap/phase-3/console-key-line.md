# Console key line

Show only the keys that act in the run's phase, so the key line never offers a key that does nothing. Part of [phase 3](README.md).

## Tasks

1. **Keys for the phase.** Each row of the table in `src/control/console.ts` names the phases its key acts in. The key line leaves a key out in any other phase, and the key reader passes over its press there. A label takes the phase, since the key line prints again only when the phase changes.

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
