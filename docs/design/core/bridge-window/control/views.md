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

Each field says whether it shows. A choice field also gives its options, its value, its notes, whether it acts, and the reason when it doesn't. The window's [setup form](../page/setup-form.md#fields) draws the fields in that order as a form, and the console's [picker](../../picker/menus.md) asks them in that order, one at a time.

- **Run mode.** Each mode, in the order the bridge gives them. A mode with no providers is off, and so is one where no provider shows, with each provider's reason. A mode that doesn't hold or hides the chosen provider drops it, with the model and the effort.
- **Provider.** The mode's providers that can play or that the setup can make ready: every provider in API key mode, since a key fixes it, and in a plan mode each one that is ready or has a [sign-in](../../picker/sign-in.md#browser-sign-in). The reasons of the others are the field's notes.
- **Plan login.** Shows once a provider with a [plan login](../../picker/sign-in.md#plan-login) is picked, with its options from `GET /sign-in-options`. It starts on the first usable login, the plan when it is ready.

  The plan is usable when its login is ready. **API key** is usable whenever the provider has an API key mode, even with no key, since picking it asks for the key. The reason of one that isn't usable is a note, and with neither usable the field is off with both.
- **Key.** Shows once a provider is picked in API key mode, or **API key** is the plan login. It says whether the provider's API key mode is ready, and holds the model list's error as the key's.
- **Sign-in.** Shows for a provider that signs in through the browser, and says whether it is signed in.
- **Model.** Off with the reason until the fields before it are answered, such as "Pick a sign-in first" or "Set a valid API key first". Then it waits for the provider's list, and a failed list is its reason. The list's warnings, and the chosen model's own warning, are its notes.
- **Effort.** The chosen model's efforts. A new model keeps the effort only when it offers it.

## Decisions

| Decision | Reason |
| --- | --- |
| Views live in the bridge, not the page | The console runs in the bridge and can't import the page's files, while the page already bundles bridge files such as `src/control/views/status-summary.ts` |
| A view takes values only from views and from bridge modules that import nothing | Lint then checks what the page bundles from the view's own imports. A value import of `config.ts` would pull in yaml and zod for one constant, with no error in the view |
| The page takes values from views and `bundledModules`, and types from any bridge module | Types keep the page in step with the control API, and don't bundle. Another module would bundle Node code. Browser globals would catch nothing, since typescript-eslint turns off `no-undef` in `.ts` files |
| The page's `tsconfig.json` loads Node's types | The bridge types it imports name the types of the bridge's dependencies, and those name Node's. Without them the type check fails in those packages, not in the page |
| A provider shows when it can play or the setup can make it ready | The key needs the provider picked to hold a key for it, and the sign-in needs it picked to sign in. A provider that nothing in the setup can fix would lead nowhere, so its reason shows under the field instead |
| The console walks the setup view's fields | The window and the console then offer the same providers, logins, and models, from one set of rules that one test covers. Each keeps its own drawing, such as the console's skipped menus and **What now?** |
| The setup view gives its fields in one order | The form lays them out in it and the console asks them in it, so neither keeps an order of its own that could drift |
| A view gives data, and each front end draws it | The window lays out a form and the console asks one question at a time, so only the rules can be shared. A test of the view covers both |
