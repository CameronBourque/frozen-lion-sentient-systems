# Control commands declared once

Each control command is written by hand in two places: its declaration and the console's keys. A new command edits both.

This debt blocks no phase or step. It builds on the [session store](../design/core/bridge-window/control/session-store.md), and [front-end-views.md](front-end-views.md) builds on it.

## Now

A command such as "set limits" is all of these:

- A declaration in `packages/core/bridge/src/control/commands/`, with its name, `input`, `when`, and `run`, which calls its part, such as `setup.ts`, or a read's declaration in `reads/`.

  `actionsFor` reads the `when`, and `call` in `control.ts` checks it before the `run`. `http.ts` serves it at `POST /<name>`, or a read at `GET /<name>`. A new command also joins `COMMANDS` in `commands/list.ts`.
- The page calls it by name, such as `call(request, "limits", ...)` in `packages/core/app/ui/src/limits-frame.ts`, typed from `COMMANDS`, so a wrong name or input fails `tsc`.
- A key in `KEYS` in `packages/core/bridge/src/control/console/console.ts`, or a menu that runs it through `call`.

Nothing checks that the console's keys match the declarations. On 2026-12-16, the 25 newest `feat` commits touched 19 to 124 files each, and most control features touched 40 to 60.

## Proposal

Declare each command once, in `packages/core/bridge/src/control/commands/`, one file each:

```ts
	export const setLimits = command({
		name: "limits",
		input: LIMITS_BODY,
		when: { phases: EVERY_PHASE, agentOnly: true },
		run: (session, input) => ...,
	});
```

The rest comes from the list of commands:

- The console binds a key or a menu row to a command by its name, and offers it where its action acts.

A new command is then one file, its widget in each front end, and its test.

## Questions

- Does the command's file also hold its console binding, or does the console keep one list of bindings by name?

## Answered

- A read, such as `models`, is declared in `src/control/reads/` with a name, an `input`, and a `run`, and no `when`, since it changes nothing. Its own list lets it share a name with a command, as the [reads](../design/core/bridge-window/control/README.md#reads) describe.
- A command that goes on after nothing can refuse it, such as `sign-in` or `start`, replies `{ ok: true, done }`, and `done` settles when it ends. The type of its `run` says so, with no flag, as the [control layer](../design/core/bridge-window/control/README.md#calls) describes.

## Done when

Each control command is declared once, the routes, the action rules, and the page's client come from the declarations, and adding a command edits no shared table.
