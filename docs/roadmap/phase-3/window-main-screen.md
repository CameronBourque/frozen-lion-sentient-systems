# Window main screen

Show the run in the window: the header with its buttons, and one feed of the current game's agent actions or log lines. Part of [phase 3](README.md).

## Tasks

1. **Header.** Show the phase, the model, the turn, and each limit as played over the limit, laid out from the [status summary](../../design/core/bridge-window/control/status-summary.md) on each status event. Mark a reached limit in color.

   Keep the layout in pure functions that return plain data, and write it to the DOM with `textContent`. Test it through the DOM under happy-dom, which a test file asks for, and add happy-dom to the root dev dependencies.

   Drop the player whose turn it is from `status-view.md`, since the status has none. Commit: `feat(core): show the run status in the bridge window`.
2. **Run buttons.** Draw **Start**, **Pause**, **Resume**, and **Stop** from the status's `actions`, off with the reason when they don't act. Each one posts its call to the control API.

   A call that the bridge refuses, such as one sent just before the status changed, shows its errors beside the buttons until the next status event. Commit: `feat(core): start and stop runs from the bridge window`.
3. **Recent records.** The bridge keeps the newest 500 `action` records and the newest 500 other records. After the first status event, `GET /events` sends both lists in one `feed` event, then the live records.

   A `LOAD_READY` line empties both lists and sends an empty `feed` event before its own record, where the log opens the game's file. An exit to the main menu keeps them.

   Put the cap of 500 in a bridge module that imports nothing, and add it to the modules that lint lets the page import. Commit: `feat(core): send the game's recent log records to the bridge window`.
4. **Agent actions.** One frame shows the feed, with **Agent actions** first. It lists each `action` record's action and reason, and the page keeps the newest 500. A `feed` event replaces the list.

   Add the logger's level to the status. While it is quieter than `decisions`, **Agent actions** is off, and the frame says why. Commit: `feat(core): show agent actions in the bridge window`.
5. **Logs.** A switch at the top of the feed shows **Logs** in place of **Agent actions**. It lists the newest 500 records apart from the actions, with warnings and errors marked. While **Agent actions** is off, the feed shows **Logs**. Commit: `feat(core): show log lines in the bridge window`.

## Done when

In a running game, the window starts a run, stops it, and resumes the same turn, and shows each action and reason within a second of the log. The header's spend matches `GET /status`.

The feed checks pass in the same game:

- Close the window during the run and open it from the tray. Check that the feed shows the same actions.
- Exit to the main menu. Check that the feed keeps the game's actions. Load a save, and check that the feed starts over at the load.
- Set `logLevel: info` and launch again. Check that **Agent actions** is off and the feed shows **Logs**.

## Record

- [design/core/bridge-window/status-view.md](../../design/core/bridge-window/status-view.md): the header, the buttons and their refusals, and the feed with its two lists, its game, and its cap.
- [design/core/bridge-window/control/control-api.md](../../design/core/bridge-window/control/control-api.md): the `feed` event.
- [design/core/bridge-window/control/README.md](../../design/core/bridge-window/control/README.md): the logger's level in the status.
- [design/core/bridge-window/control/status-summary.md](../../design/core/bridge-window/control/status-summary.md) and [rules/code/lint.md](../../rules/code/lint.md): the module with the cap that the page imports.
- [glossary/core.md](../../glossary/core.md): the feed.
