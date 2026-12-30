# Views

What a front end shows of a feature, as data with no layout, which the console and the window each draw. Part of the [control layer](README.md).

`src/control/views/` holds a file for each feature's view. A view takes the choices so far and what the front end has read. It gives each field's options, whether it acts, and the reason when it doesn't, and the change each choice makes. The front end draws the fields and sends the [commands](README.md#calls).

The console and the window offer the same features, so a feature's view lands with a drawing in each.

- **Imports.** The page bundles every view with esbuild, so a view does no I/O and imports no `node:` module. It takes values only from other views and from the bridge modules that import nothing, which `bundledModules` in `eslint.config.js` lists, and only types from the rest of the bridge.

  Lint checks the imports, as [code/lint.md](../../../../rules/code/lint.md) says, and the page build fails if a view brings in a package, as the [bridge window build](../build.md#build) says.
- **Tests.** A view's tests sit in `test/control/views/`, and check what the front ends show with no DOM or terminal.

## Shared views

- `status-summary.ts` and `amounts.ts` give the [status summary](status-summary.md) and the amount formats.
- `agent-label.ts` gives the [agent label](#agent-label).
- `limit-rows.ts` gives the [limit rows](limits.md#limit-rows).
- `mcp-choice.ts` gives the MCP state and choice for the console's [**Connection help**](../console/mcp-screens.md) and the window's [MCP frame](../page/frames.md).
- `connections.ts` gives the [**Main menu**](../page/screens.md#main-menu)'s connections.
- `feed-lists.ts` gives the [feed's lists](../page/feed/lists.md), `feed-rows.ts` gives the [feed view](#feed-view), and `feed-list.ts` gives the [feed list view](#feed-list-view).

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

## Feed view

`feedRow` in `src/control/views/feed-rows.ts` gives what a feed record shows, by the list that `feedListOf` puts it in, with its local time. The window's [feed frame](../page/feed/frame.md) draws each row as an item, and the full-screen console's [feed pane](../console/full-screen/feed-pane.md) as a line.

- **Agent.** Each action and note names its agent, from the record's [`playerName`](../../bridge/logs.md), as its [label](#agent-label), with one agent in the game too.
- **Actions.** The kind and the reason. The kind is the action's `order`, or else its tool, in words: **Found city** for `unit_action`'s `found_city`, **End turn** for `end_turn`. A failed action has its failure, after **Failed**.
- **Notes.** The kind and the text: **Plan** and the plan, **Journal** and the entry, **Decision** with its id, the decision, and its reason as the detail, after **Because**, and **Result of** the decision's id, and the result. A note that wasn't saved has its failure, after **Not saved**.
- **Logs.** The level and the message. A warning or an error has the same word the console prints, `warning` or `error`.

`feedTabs` gives each list's label, whether it is off, and why. A list is off while the logger's level is quieter than its list's level in the table, as the log then holds none of its records.

Both **Actions** and **Notes** are at `ACTION_LEVEL` in `src/log-levels.ts`, which is `decisions`, so they turn off together.

- **Reason.** Each off list's reason names the records the log leaves out and the `logLevel` that shows them. The view's note names every list that is off, in one reason.
- **Shown.** While the chosen list is off, the view shows **Logs**, which is never off, and the chosen list again once it is back on.

## Agent label

`agentLabel` in `src/control/views/agent-label.ts` gives what the front ends call an agent: its name, or its player ID when it has none, such as **Player 2**. The feed view and the [status summary](status-summary.md) use it.

## Feed list view

`src/control/views/feed-list.ts` holds one list's records as a front end shows them, with the pages it reads back and the marker for new records. The front end says whether the list follows, and asks for a page when it reaches the top. The window's [feed frame](../page/feed/frame.md) draws it.

- **Following.** A list that follows holds the newest 500 records. `withEntry` adds each record, and `withEntries` replaces the list on a `feed` event, which follows again.
- **Marker.** While a list is scrolled up, it keeps every record it has, and the records that arrive go under a **New records** marker.
- **Older pages.** `askOlder` gives the cursor of the list's oldest record, for the [page](../page/feed/pages.md#pages) before it, one page at a time. `withOlder` puts the page above the records.

  A list with fewer than 500 records asks for none, because the bridge's list then holds every record of the game. Neither does a list whose oldest record has no cursor, or whose last page said no older records are left.
- **Back at the bottom.** `atBottom` drops the loaded pages and the marker, and keeps the newest 500 records. A `feed` event drops them too. A page that answers after a drop is dropped.
- **Failed pages.** A page that doesn't load gives the list its reason, `Can't load older records:` and the error. The list asks for no more pages until it drops its pages.

## Decisions

| Decision | Reason |
| --- | --- |
| Views live in the bridge, not the page | The console runs in the bridge and can't import the page's files, while the page already bundles bridge files such as `src/control/views/status-summary.ts` |
| A view takes values only from views and from bridge modules that import nothing | Lint then checks what the page bundles from the view's own imports. A value import of `config.ts` would pull in yaml and zod for one constant, with no error in the view |
| The page takes values from views and `bundledModules`, and types from any bridge module | Types keep the page in step with the control API, and don't bundle. Another module would bundle Node code. Browser globals would catch nothing, since typescript-eslint turns off `no-undef` in `.ts` files |
| The page's `tsconfig.json` loads Node's types | The bridge types it imports name the types of the bridge's dependencies, and those name Node's. Without them the type check fails in those packages, not in the page |
| A provider shows when it can play or the setup can make it ready | The key needs the provider picked to hold a key for it, and the sign-in needs it picked to sign in. A provider that nothing in the setup can fix would lead nowhere, so its reason shows under the field instead |
| The console walks the setup view's fields | The window and the console then offer the same providers, logins, and models, from one set of rules that one test covers. Each keeps its own drawing, such as the console's skipped menus and **What now?** |
| The feed view gives each record's words, and each front end its layout | An action named in words in the window and by its tool in the console would read as two records. The window lays out items with a muted detail, and the console lines of text |
| Every row names its agent, not only in a game with several | A rule for one agent would change the rows when a second one acts, and the name tells you whom you watch |
| A tab turns off below its list's level, with the reason | At `info` or quieter the log holds no actions or notes, so an empty list would look like an agent that does nothing |
| Kinds in words, and a tool that takes many actions shows the one it took | A player reads **Found city** faster than `unit_action`, and every `unit_action` would look alike |
| The view shows **Logs** while the chosen list is off, and the chosen list after | **Logs** holds records at every level. Turning the chosen list back on returns the user to the list they picked |
| A list scrolled up keeps every record, and drops the loaded pages at the bottom | Cutting the oldest records would take away the ones the user scrolled up to read. At the bottom the user reads the newest records, and the page's memory comes from the game's |
| The records that arrive while scrolled up show under a marker | The user sees where the new records start, without a jump from the record they read |
| A list asks for older pages only while it holds 500 records | A list with fewer holds the whole game, and a request would read back through the game's files to find nothing |
| A page that answers after a drop is dropped | After a load it holds another game's records, and after a return to the bottom it would add records above the newest 500 |
| A failed page stops the list asking until it drops its pages | A list at its top would ask again on each scroll event |
| The setup view gives its fields in one order | The form lays them out in it and the console asks them in it, so neither keeps an order of its own that could drift |
| No check pairs each view with its drawings | Each view's tests cover its rules for both front ends, and a feature lands in both in the same change |
| A view gives data, and each front end draws it | The window lays out a form and the console asks one question at a time, so only the rules can be shared. A test of the view covers both |
