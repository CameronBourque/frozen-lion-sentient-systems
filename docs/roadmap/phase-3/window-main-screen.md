# Window main screen

Show the run in the window: the header with its buttons, and one feed of agent actions or log lines. Part of [phase 3](README.md).

## Tasks

1. **Page build and event reader.** esbuild bundles `packages/core/app/ui/src/main.ts` into `ui/dist/`, with the colors from the spike in a CSS file.

   Add `readEvents(response)` in `ui/src/events.ts`, which splits a `fetch` body into server-sent events, and add `ui/src/` to the Vitest coverage include.

   Commit: `feat(core): read control events in the bridge window`.
2. **Header.** Show the phase, the model, the turn, and each limit as played over the limit, from each status event.

   Draw **Start**, **Pause**, **Resume**, and **Stop** from the status's `actions`, off with the reason when they don't act. Keep the drawing in pure functions, and test them. Commit: `feat(core): show the run status in the bridge window`.
3. **Feed.** One frame shows **Agent actions** or **Logs**, with a switch at its top and **Agent actions** first.

   Agent actions list each `action` record's action and reason. Logs list the newest 500 log lines, with warnings and errors marked. Commit: `feat(core): show actions and log lines in the bridge window`.

## Done when

In a running game, the window starts a run, stops it, and resumes the same turn, and shows each action and reason within a second of the log. The header's spend matches `GET /status`.

## Record

- [design/core/bridge-window/status-view.md](../../design/core/bridge-window/status-view.md): the header and the feed.
