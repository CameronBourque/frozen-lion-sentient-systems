# Control commands declared once

Each control command is written by hand in five places: its declaration, the control layer, the HTTP routes, the page's requests, and the console's keys. A new command edits them all.

This debt blocks no phase or step. It builds on the [session store](../design/core/bridge-window/control/session-store.md), and [front-end-views.md](front-end-views.md) builds on it.

## Now

A command such as "set limits" is all of these:

- A method of the `Control` type in `packages/core/bridge/src/control/control.ts`, with its body in its part's file, such as `setup.ts`.
- A declaration in `packages/core/bridge/src/control/commands/`, with its name and its `when`, which `actionsFor` reads. A new command also joins `COMMANDS` in `commands/list.ts`.
- A route in `controlRoutes` in `packages/core/bridge/src/control/window/http.ts`, with its zod body. On 2026-12-16 the table had 22 routes.
- A `post` or `read` call in the page, such as `post(request, "/limits", ...)` in `packages/core/app/ui/src/limits-frame.ts`, with its path as text. On 2026-12-16 the page made 17 such calls.
- A key in `KEYS` in `packages/core/bridge/src/control/console/console.ts`, or a menu that calls `Control`.

Nothing checks that the page's paths and bodies match the routes. On 2026-12-16, the 25 newest `feat` commits touched 19 to 124 files each, and most control features touched 40 to 60.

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

- One dispatcher checks each command's action before its `run`, so no call checks its own.
- `http.ts` serves each command at `POST /<name>` with its `input`, and each read at `GET /<name>`, so the route table goes away.
- The page calls a typed client built from the same list, `call("limits", { ... })`, so a wrong path or body fails `tsc`.
- The console binds a key or a menu row to a command by its name, and offers it where its action acts.

A new command is then one file, its widget in each front end, and its test.

## Questions

- Do reads, such as `GET /models`, take the same shape with no `when`?
- Do the commands that wait, such as `signIn` and `applySetup`, say in their declaration which part of the wait the reply covers?
- Does the command's file also hold its console binding, or does the console keep one list of bindings by name?

## Done when

Each control command is declared once, the routes, the action rules, and the page's client come from the declarations, and adding a command edits no shared table.
