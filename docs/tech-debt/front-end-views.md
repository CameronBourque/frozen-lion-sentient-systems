# Shared views for the console and the window

The console and the window must offer the same features. Some views are shared already, but the setup and the feed are built twice, and the console lacks the window's feed.

This debt blocks no phase or step. It builds on the [commands](../design/core/bridge-window/control/README.md#calls), which each front end takes by name.

## Now

- These views are shared already. Each gives the parts that both front ends lay out:
	- `packages/core/bridge/src/control/status-summary.ts` for the header.
	- `packages/core/bridge/src/control/limit-rows.ts` for the limits.
	- `packages/core/bridge/src/control/mcp-choice.ts` for the Connection help.
	- `packages/core/bridge/src/control/connections.ts` for the Main menu.
- The setup is built twice. The console asks one question at a time in `packages/core/bridge/src/model/picker.ts` and `packages/core/bridge/src/control/console/pick-setup.ts`.
- The window shows a form in `packages/core/app/ui/src/setup-form.ts`, `key-field.ts`, and `sign-in-field.ts`. Its rules live in the [setup view](../design/core/bridge-window/control/views.md#setup-view), `packages/core/bridge/src/control/views/setup.ts`, which the console doesn't use yet.
- Both front ends read the same options from `packages/core/bridge/src/model/setup.ts`, but each decides which field shows next and what it says.
- The window's feed has tabs for actions, notes, and logs, and pages back through older records with `GET /records`, as [design/core/bridge-window/page/feed/README.md](../design/core/bridge-window/page/feed/README.md) says.
- The full-screen console's pane shows the newest 1000 log lines, with no tabs and no older records, as [design/core/bridge-window/console/full-screen/log-pane.md](../design/core/bridge-window/console/full-screen/log-pane.md) says.

## Proposal

Give each feature one view in `packages/core/bridge/src/control/views/` that holds what to show and what each choice does, with no layout. Each front end draws the view its own way.

- **Setup.** One setup view gives the fields in order, which ones show for the choices so far, their options, and each field's error. The window draws them as a form, and the console asks the shown fields one at a time. The two `picker.ts` and form files keep only their drawing.
- **Feed.** The console draws `packages/core/bridge/src/control/feed.ts` and its lists, with a key that switches the list and scrolling that pages back through `feed.page`, as the window's feed does. The pane's own store of 1000 lines goes away.
- **New features.** A feature adds its view and a command, then one drawing in each front end. A test of the view covers what both front ends show.

## Questions

- Does the line console, which leaves scrolling to the terminal, show the lists too, or only the full screen?
- Does a check list each view with its console drawing and its window drawing, so a feature can't land in one front end only?

## Done when

The console has the feed's lists and older pages, the setup's field logic lives in one view, and each feature in one front end exists in the other.
