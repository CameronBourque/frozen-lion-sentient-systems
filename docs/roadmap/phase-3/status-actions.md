# Actions in the status

Give the status the session, the game link, and the actions that act now, so both front ends draw their keys and buttons from one list. Part of [phase 3](README.md).

## Tasks

1. **Session and game link.** Add the session (`launching`, `ready`, or `quitting`) and the game link (connected or not) to `status()` in `src/control/runs.ts`, apart from the run's phase. Commit: `feat(core): add the session and the game link to the status`.
2. **Actions.** Add `actions` to the status: each command with whether it acts now and, when it doesn't, the reason, such as "Stop the run to edit". The control layer works the list out from the phases. Commit: `feat(core): list the actions that act now in the status`.
3. **Key line.** Make the console's key table in `src/control/console/console.ts` read `actions` for which keys show and act, in place of its own phases for each key. Commit: `refactor(core): draw the console's key line from the status`.

## Done when

Tests cover the actions in each phase and session state, and the console's key line shows the same keys in each phase as before.

## Record

- [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls): the session, the game link, and `actions`.
- [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md#status-line-and-keys): the key line reads `actions`.
