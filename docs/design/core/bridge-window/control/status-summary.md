# Status summary

What the front ends show of the status, as parts that the console and the window each lay out. Part of the [control layer](README.md).

`summarize` in `src/control/status-summary.ts` turns a [status](README.md#calls) into these parts:

- **Connection.** Who plays the turns, as the [connection](session.md#connection) says.
- **Links.** One part for each link that is down, the game first: the game while its tuner is disconnected, from the status's [game link](session.md), and the model while a failed call [waits](session.md#model-link) to be made again, with its reason, its next call, and whether a pause holds it. None while both answer.
- **Agents.** The model's id, or "end turn only", or "no model" when agents can't play.
- **Phase.** The run's phase, or "checking setup" in its place while a setup is checked, since no start acts until the check ends.
- **Turn.** The last game turn a turn signal named, and none until one does.
- **Limits.** One part for each [session limit](limits.md#session-count), in the order turns, tokens, and cost. Each part has what the session counted toward the limit, the count it stops at or none, and whether the count reached it.

  The turns and the tokens always have a part. The cost has one once there is one or a cost limit is set, since a model with no price never counts a dollar, as in a [plan mode](../../run-modes/modes.md).
- **Setup.** The [applied setup](setup.md#applied-setup) that the next start plays: none yet, agents that end each turn with no model, or the model's id, its provider, its run mode's label, and its effort.

`tokenCount` and `dollars` in `src/control/amounts.ts` write a count of tokens and a cost, for every front end. `SESSION_AMOUNTS` there names the one that writes each session limit's count and limit, and `SESSION_UNITS` the unit after them, such as " tokens".

`linkText` in `src/control/status-summary.ts` writes what the front ends say of a link that is down, so the window's [link line](../page/header.md#link-line) and the full-screen console's [header](../console/full-screen/layout.md#header) say the same thing.

Both files import nothing but types, `src/unset.ts`, and `src/model/run-modes.ts`, which import nothing, so the window's page bundles them with no yaml, zod, or Node module. `src/control/feed-lists.ts`, the [feed](../page/feed/README.md)'s lists, and `src/log-levels.ts`, the [log levels](../../bridge/logs.md), import nothing but types too.

`src/control/limit-rows.ts`, the [limit rows](limits.md#limit-rows), imports only `src/unset.ts`, `src/control/amounts.ts`, and types.

Lint allows the page these six bridge modules as values, and any bridge module as types, as [lint.md](../../../../rules/code/lint.md) says.

The page build fails if one of them brings in a package, as the [bridge window](../README.md#build-and-release) says.

Each front end decides its own layout from the parts, such as the console's [status lines](../console/keys.md#status-line-and-keys) and the full-screen console's [header](../console/full-screen/layout.md#header).

## Decisions

| Decision | Reason |
| --- | --- |
| The links are one part, a list of the ones that are down | Each front end shows a link only while it is down, and both links say the same kind of thing, so one list draws them in order. A part for each would make every front end check each one |
| One summary for every front end, and a layout in each | The console's line, the full-screen console's header, and the window's header show the same facts in different space. Rules kept in each would drift, so a cost could show in one and not another |
| The summary gives numbers, not text | The window marks a reached limit with color, and the console with words. Each front end writes the parts its own way, with the shared amount formats |
| The cost shows by what the session counted and the cost limit, not by the run mode | The Agent SDK mode has a price with an API key and none on a plan, so the mode doesn't say whether a dollar counts. A cost limit with no price still shows, so the user sees it can't stop the run |
| The summary imports only modules that import nothing | The window's page bundles it, and a value import of `config.ts` would pull in yaml and zod for one constant |
| Lint allows the page listed bridge modules as values, and any as types | Types keep the page in step with the control API, and the bundle drops them. Another bridge module would bundle Node code. Browser globals would catch nothing, since typescript-eslint turns off `no-undef` in `.ts` files |
| The page's `tsconfig.json` loads Node's types | The bridge types it imports name the types of the bridge's dependencies, and those name Node's. Without them the type check fails in those packages, not in the page |
