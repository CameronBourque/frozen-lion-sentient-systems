# Window status view

Show the run's status in the window, from the control API's events. Part of [phase 3](README.md).

## Tasks

1. **Page build and event reader.** esbuild bundles `packages/core/app/ui/src/main.ts` into `ui/dist/`, with the colors from the spike in a CSS file.

   Add `readEvents(response)` in `ui/src/events.ts`, which splits a `fetch` body into server-sent events, and add `ui/src/` to the Vitest coverage include. Commit: `feat(core): read control events in the bridge window`.
2. **Status panel.** Show the phase, the turn, the player, the countdown, and the run's tokens and cost against each limit, from `GET /status` and each status event. Keep the drawing in pure functions that return the text for each field, and test them.

   Commit: `feat(core): show the turn, countdown, and spend in the bridge window`.
3. **Actions and log lines.** List each `action` record's action and reason, and the newest 500 log lines, with warnings and errors marked. Commit: `feat(core): show actions and log lines in the bridge window`.

## Done when

In a running game, with a run started by `POST /start`, since the window has no **Start** yet, the window shows each action and reason within a second of the log. The countdown and spend match `GET /status`.

## Record

Nothing new. [status-view.md](../../design/core/bridge-window/status-view.md) already describes it.
