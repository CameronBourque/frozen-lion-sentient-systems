# Window controls

Add the **Start** and **Stop** buttons and the limits panel to the window. Part of [phase 3](README.md).

## Tasks

1. **Start and Stop.** Add **Start** and **Stop**, which call `POST /start` and `POST /stop`. **Start** is on only in the `idle` phase, and **Stop** only in `running`. Commit: `feat(core): start and stop runs from the bridge window`.
2. **Limits panel.** Beside **Start**, show a field for the turn count and each spending limit in [limits.md](../../design/core/bridge-window/limits.md), with its unit, its value, and a mark on each override.

   Changing a field calls `POST /turns` or `POST /limits`, and a 400 shows its message under the field. Each override has **Use config value**. Commit: `feat(core): set limits from the bridge window`.

## Done when

In a running game, the window starts a run, stops it, and resumes the same turn. A turn count of 1 set in the window stops the run after one turn, and the countdown shows it first.

## Record

Nothing new. [runs.md](../../design/core/bridge-window/runs.md) and [limits.md](../../design/core/bridge-window/limits.md) already describe it.
