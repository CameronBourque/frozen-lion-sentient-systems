# Views

What a front end shows of a feature, as data with no layout, which the console and the window each draw. Part of the [control layer](README.md).

`src/control/views/` holds a file for each feature's view. A view takes the choices so far and what the front end has read. It gives each field's options, whether it acts, and the reason when it doesn't, and the change each choice makes. The front end draws the fields and sends the [commands](README.md#calls).

- **Imports.** The page bundles every view with esbuild, so a view does no I/O and imports no `node:` module. It takes values only from other views, and only types from the rest of the bridge. Lint checks the imports, as [code/lint.md](../../../../rules/code/lint.md) says.
- **Tests.** A view's tests sit in `test/control/views/`, and check what the front ends show with no DOM or terminal.

## Setup view

`formFields` in `src/control/views/setup.ts` gives the setup's fields, and `showsKey` and `signInOf` say when the API key and the sign-in show. The window's [setup form](../page/setup-form.md#fields) draws them and says what each field holds.

The console's picker in `src/model/picker.ts` still holds its own rules, as [front-end-views.md](../../../../tech-debt/front-end-views.md) says.

## Decisions

| Decision | Reason |
| --- | --- |
| Views live in the bridge, not the page | The console runs in the bridge and can't import the page's files, while the page already bundles bridge files such as `src/control/status-summary.ts` |
| A view takes only types from the rest of the bridge | Lint then checks what the page bundles from the view's own imports. A value from a bridge file could bring in a Node module, yaml, or zod with no error in the view |
| A view gives data, and each front end draws it | The window lays out a form and the console asks one question at a time, so only the rules can be shared. A test of the view covers both |
