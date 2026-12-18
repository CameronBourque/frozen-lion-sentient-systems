# Shared views for the console and the window

The console and the window must offer the same features. Some views are shared already, but the setup and the feed are built twice, and the console lacks the window's feed.

This debt blocks no phase or step. It builds on the [commands](../design/core/bridge-window/control/README.md#calls), which each front end takes by name.

## Now

- `packages/core/bridge/src/control/views/` holds the views that both front ends draw, such as the status summary and the limit rows, as [views.md](../design/core/bridge-window/control/views.md#shared-views) lists.
- The setup's rules live in the [setup view](../design/core/bridge-window/control/views.md#setup-view), `packages/core/bridge/src/control/views/setup.ts`. The window draws its fields as a form in `packages/core/app/ui/src/setup-form.ts`, and the console's picker in `packages/core/bridge/src/control/console/picker.ts` asks them one at a time.
- The window's feed has tabs for actions, notes, and logs, and pages back through older records with `GET /records`, as [design/core/bridge-window/page/feed/README.md](../design/core/bridge-window/page/feed/README.md) says.
- The full-screen console's pane shows the feed's lists, with Tab to switch them, and no older records yet, as [design/core/bridge-window/console/full-screen/feed-pane.md](../design/core/bridge-window/console/full-screen/feed-pane.md) says.

## Proposal

Each feature has one view in `packages/core/bridge/src/control/views/` that holds what to show and what each choice does, and each front end draws it its own way. The setup view gives its fields in order, which the window draws as a form and the console asks one at a time.

The setup's flows stay as they are. The view moves the rules, and the drawings keep their own ways to show them, such as the console skipping a field with one option and its **What now?** menu after a failure.

Only the full-screen console shows the feed's lists, since the line console has no pane and leaves scrolling to the terminal. No check pairs each view with its drawings, since each view's tests and the rule that a feature lands in both front ends cover it.

## Tasks

1. **Ordered fields.** `setupFields` in the setup view gives the run mode, provider, key, sign-in, model, and effort in order, each with whether it shows, whether it acts and why not, its options, its value, and its note. The form draws from them, with no change on screen.

   Commit: `refactor(core): give the setup's fields in order from the setup view`.
2. **Providers.** The setup view shows a provider that can play, or that the setup can fix with a key or a sign-in, and gives the others' reasons as the field's note. A run mode with no provider shown is off with those reasons. The picker takes them from the view, in place of `offeredProviders`.

   Commit: `refactor(core): take the setup's providers from the setup view`.
3. **Plan login.** The setup view gives the sign-in choice from the `sign-in-options` read, with the picker's rule for which logins are usable, and shows the key field for **API key**. The form draws it and sends the choice. Delete the plan login debt and move its decisions to the design.

   Commit: `feat(core): choose the plan login or the API key in the setup form`.
4. **Console setup.** `pickModel` walks the setup view's shown fields in order, and keeps only the console's drawing: its menus, the key question, the keep question, and **What now?**. Move the rules from `docs/design/core/picker/` to [views.md](../design/core/bridge-window/control/views.md).

   Commit: `refactor(core): walk the setup view's fields in the console's picker`.
5. **Console feed.** The [feed view](../design/core/bridge-window/control/views.md#feed-view) gives each record's words and each list's tab, which the window draws.

   Then the full-screen console's pane draws the feed's lists from `packages/core/bridge/src/control/feed.ts` in place of its own store of 1000 lines. It opens on **Actions**, as the window does, Tab switches the list, and each list keeps its own scroll.

   Commits: `refactor(core): give the feed's rows from a view`, then `feat(core): show the feed's lists in the full-screen console`.
6. **Older pages.** Scrolling up past the pane's oldest line reads the page before it through `feed.page`, as the window's feed does.

   Commit: `feat(core): page back through older records in the full-screen console`.

## Done when

The console has the feed's lists and older pages, the setup's field logic lives in one view, and each feature in one front end exists in the other.

The setup flows stay as they are: `packages/core/bridge/test/control/console/picker.test.ts` passes with changes only to how it passes the picker its inputs, and the form's tests show the same fields for the current providers.
