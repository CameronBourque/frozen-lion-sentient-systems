# Actions in the status

Give the status the session, the game link, and the actions that act now, so both front ends draw their keys and buttons from one list. Part of [phase 3](README.md).

## Tasks

1. **Session and game link.** Add the session and the game link (`connected` or `disconnected`) to `status()` in `src/control/runs.ts`, apart from the run's phase.

   The session is `launching` until `main.ts` calls `control.ready()` once the front end is attached, before any start at launch. It is `ready` after that, and `quitting` once the bridge decides to exit.

   The control layer reads the game link from the tuner client's `connected` and `disconnected` events. Commit: `feat(core): add the session and the game link to the status`.
2. **Actions.** Add `actions` to the status in a new `src/control/actions.ts`. It is a record with one entry for each control call: `start`, `stop`, `pause`, `resume`, `limits`, and `quit`.

   Each entry says whether the call acts now and, when it doesn't, the reason, such as "No run plays".

   A pure function works the record out from the session and the phase, and each call checks its own entry in place of its own phase check. Commit: `feat(core): list the actions that act now in the status`.
3. **Key line.** Make the console's key table in `src/control/console/console.ts` read `actions` for which keys show and act, in place of its own phases for each key.

   The space key shows **Pause** or **Resume**, whichever acts. Enter and Ctrl+C stay the console's own keys. Commit: `refactor(core): draw the console's key line from the status`.

## Done when

Tests cover the actions in each phase and session state, the game link as the client connects and disconnects, and the console's key line shows the same keys in each phase as before.

## Record

- [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls): the session, the game link, `ready()`, and `actions`, with the reason for one guard for each call in `## Decisions`.
- [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md#status-line-and-keys): the key line reads `actions`.
- [glossary/core.md](../../glossary/core.md): add **Bridge session** and **Game link**.
