# Views

What a front end shows of a feature, as data with no layout, which the console and the window each draw. Part of the [control layer](README.md).

`src/control/views/` holds a file for each feature's view. A view takes the choices so far and what the front end has read. It gives each field's options, whether it acts, and the reason when it doesn't, and the change each choice makes. The front end draws the fields and sends the [commands](README.md#calls).

- **Imports.** The page bundles every view with esbuild, so a view does no I/O and imports no `node:` module. It takes values only from other views and from the bridge modules that import nothing, which `bundledModules` in `eslint.config.js` lists, and only types from the rest of the bridge.

  Lint checks the imports, as [code/lint.md](../../../../rules/code/lint.md) says, and the page build fails if a view brings in a package, as the [bridge window](../README.md#build-and-release) says.
- **Tests.** A view's tests sit in `test/control/views/`, and check what the front ends show with no DOM or terminal.

## Shared views

- `status-summary.ts` and `amounts.ts` give the [status summary](status-summary.md) and the amount formats.
- `limit-rows.ts` gives the [limit rows](limits.md#limit-rows).
- `mcp-choice.ts` gives the MCP state and choice for the console's [**Connection help**](../console/mcp-screens.md) and the window's [MCP frame](../page/frames.md).
- `connections.ts` gives the [**Main menu**](../page/screens.md#main-menu)'s connections.
- `feed-lists.ts` gives the [feed's lists](../page/feed/lists.md).

## Setup view

`setupFields` in `src/control/views/setup.ts` gives the setup's fields in the order of `SETUP_FIELD_NAMES`: run mode, provider, plan login, key, sign-in, model, and effort, and whether **Save** acts.

Each field says whether it shows. A choice field also gives its options, its value, its notes, whether it acts, and the reason when it doesn't. The window's [setup form](../page/setup-form.md#fields) draws the fields in that order and says what each one holds.

The console's picker in `src/model/picker.ts` takes its run modes, providers, and usable plan logins from the setup view, and still holds its other rules, as [front-end-views.md](../../../../tech-debt/front-end-views.md) says.

## Decisions

| Decision | Reason |
| --- | --- |
| Views live in the bridge, not the page | The console runs in the bridge and can't import the page's files, while the page already bundles bridge files such as `src/control/views/status-summary.ts` |
| A view takes values only from views and from bridge modules that import nothing | Lint then checks what the page bundles from the view's own imports. A value import of `config.ts` would pull in yaml and zod for one constant, with no error in the view |
| The page takes values from views and `bundledModules`, and types from any bridge module | Types keep the page in step with the control API, and don't bundle. Another module would bundle Node code. Browser globals would catch nothing, since typescript-eslint turns off `no-undef` in `.ts` files |
| The page's `tsconfig.json` loads Node's types | The bridge types it imports name the types of the bridge's dependencies, and those name Node's. Without them the type check fails in those packages, not in the page |
| The setup view gives its fields in one order | The form lays them out in it and the console asks them in it, so neither keeps an order of its own that could drift |
| A view gives data, and each front end draws it | The window lays out a form and the console asks one question at a time, so only the rules can be shared. A test of the view covers both |
