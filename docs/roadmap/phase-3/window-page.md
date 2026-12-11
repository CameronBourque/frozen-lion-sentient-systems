# Window page

Build the window's page, connect it to the bridge, and read the control events, with nothing new on screen yet. Part of [phase 3](README.md).

## Tasks

1. **Leaf limit rules.** Move `UNSET` and `reachesLimit` into `src/unset.ts`, which imports nothing, so the page can bundle them without yaml or zod. Every file that uses them imports them from it.

   Commit: `refactor(core): move the limit rules the page needs into a leaf module`.
2. **Status summary.** Add a pure module in `src/control/` that turns a `RunStatus` into parts: the phase, the agent, the turn, and each limit with its played amount, its value, and whether it is reached. A measure the run mode doesn't have, such as cost outside API key mode, has no part.

   The console's status lines use it, and print the same text. Commit: `refactor(core): share the status summary between the front ends`.
3. **Page checks.** Add `ui/tsconfig.json` with the DOM lib, a `typecheck` script in the app workspace, and an empty `ui/src/main.ts`. Its tests go in `ui/test/`.

   In `eslint.config.js`, refuse `node:` imports in the page, and value imports from the bridge but the modules with no other imports. The page counts as an importer in `scripts/test-only-exports/`.

   Commit: `chore(core): type-check and lint the bridge window page`.
4. **Page build.** `prepare.mjs` builds the page before the bridge. It copies `index.html` and `style.css`, with the colors from the spike, and esbuild bundles `ui/src/main.ts` for the browser. The build fails if the bundle holds a package.

   The CSP drops inline styles, and the window grows to 960 by 640.

   Commit: `feat(core): bundle the bridge window page`.
5. **Bridge address.** Add `connect()` in `ui/src/bridge.ts`. It listens for the `bridge-ready` event, then asks the `bridge_address` command, and gives back a request function that adds the bridge's URL and token.

   `main.ts` connects and logs the phase from `GET /status`. Commit: `feat(core): connect the bridge window to the bridge`.
6. **Event reader.** Add `readEvents(response)` in `ui/src/events.ts`, an async generator that splits the body of `GET /events` into `ControlEvent`s, which it imports from the bridge as a type. `main.ts` logs each event.

   Commit: `feat(core): read control events in the bridge window`.

## Done when

`npm run app` opens the window, and its console logs the first status event from the bridge. `npm run typecheck` and `npm run lint` check `ui/`, and the console's status lines print as before.

## Record

- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md): the page build and its check on the bundle, the window's size, and the CSP with no inline styles.
- [design/core/bridge-window/control/control-api.md](../../design/core/bridge-window/control/control-api.md): how the page finds the bridge and reads the events.
- [design/core/bridge-window/control/status-summary.md](../../design/core/bridge-window/control/status-summary.md): the parts that the console and the window lay out, and the bridge modules the page imports.
