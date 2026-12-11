# Window main screen

Show the run in the window: the header with its buttons, and one feed of agent actions or log lines. Part of [phase 3](README.md).

## Tasks

1. **Header.** Show the phase, the model, the turn, and each limit as played over the limit, laid out from the [status summary](../../design/core/bridge-window/control/status-summary.md) on each status event. Keep the layout in pure functions, and test them.

   Drop the player whose turn it is from `status-view.md`, since the status has none. Commit: `feat(core): show the run status in the bridge window`.
2. **Run buttons.** Draw **Start**, **Pause**, **Resume**, and **Stop** from the status's `actions`, off with the reason when they don't act. Each one posts its call to the control API.

   Commit: `feat(core): start and stop runs from the bridge window`.
3. **Agent actions.** One frame shows the feed, with **Agent actions** first. It lists each `action` record's action and reason, the newest 500. Commit: `feat(core): show agent actions in the bridge window`.
4. **Logs.** A switch at the top of the feed shows **Logs** in place of **Agent actions**. It lists the newest 500 log lines apart from the actions, with warnings and errors marked.

   Commit: `feat(core): show log lines in the bridge window`.

## Done when

In a running game, the window starts a run, stops it, and resumes the same turn, and shows each action and reason within a second of the log. The header's spend matches `GET /status`.

## Record

- [design/core/bridge-window/status-view.md](../../design/core/bridge-window/status-view.md): the header, the buttons, and the feed with its two lists.
