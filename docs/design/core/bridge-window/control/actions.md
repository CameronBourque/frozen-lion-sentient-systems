# Actions

Which control calls act now, and the reason for each one that doesn't. Part of the [control layer](README.md).

`actions` in the status has one entry for each call that a front end makes: `connect`, `main-menu`, `start`, `stop`, `pause`, `resume`, `limits`, `setup`, `sign-in`, and `quit`. Each entry says whether the call acts now, and the reason when it doesn't.

`actionsFor` in `src/control/actions.ts` works them out from the session, the connection, the phase, the setup state, the sign-in state, and the session limit that is reached, with one rule for each action.

- A call does nothing while its action doesn't act. `setLimits`, `applySetup`, `signIn`, `connect`, and `toMainMenu` return the reason as their error, so the control API replies 400 with it.
- In a `ready` session, `connect`, `main-menu`, `start`, `setup`, and `sign-in` act in `idle`, `stop` in `running` and `paused`, `pause` in `running`, and `resume` in `paused`. `limits` and `quit` act in every phase.
- `start`, `limits`, `setup`, and `sign-in` act only with the `agent` connection. They refuse with "No connection is chosen" under `none`, and with "The MCP client plays the turns" under `mcp`. `main-menu` refuses under `none` too.
- `start` acts only with a setup applied, and refuses with "No setup is applied" otherwise. It also refuses while a [session limit](limits.md#session-count) is reached, with the limit as its reason.
- While a setup is checked, `connect`, `main-menu`, `start`, `setup`, and `sign-in` don't act, so none races the check.
- While a sign-in waits, `connect`, `main-menu`, `setup`, and `sign-in` don't act, since a setup check reads the plan's tokens and a second sign-in replaces them.
- A switch of the connection waits for both, so a check or a sign-in never ends on a connection other than the one it started on.
- While the session is `launching`, only `quit` acts, so a closed stdin or a control API that can't start still stops the bridge. While it is `quitting`, nothing acts, and a second `quit()` resolves with the first.
- The bridge's own stops, from a quit, the turn count, a turn, and the game's end, read only the phase, so a quit stops the run after it sets the session.
- `actions` covers only the calls. The console's Enter, `h`, and Ctrl+C keys aren't calls, and stay the console's own.

## Decisions

| Decision | Reason |
| --- | --- |
| Each call checks its own entry in `actions`, in place of its own phase check | A button that a front end draws as on and the call behind it read one rule, so they can't disagree. The reason a call refuses is the reason the front end shows |
| `actions` is a record by call name, not a list | A front end looks up the call it draws, and the type makes sure every call has an entry |
