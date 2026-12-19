# Actions

Which control calls act now, and the reason for each one that doesn't. Part of the [control layer](README.md).

`actions` in the status has one entry for each call that a front end makes: `connect`, `main-menu`, `start`, `stop`, `pause`, `resume`, `limits`, `use-config-value`, `setup`, `api-key`, `sign-in`, `keep-sign-in`, and `quit`. Each entry says whether the call acts now, and the reason when it doesn't.

Each call is a command declared in its own file in `src/control/commands/`, with its name, its `input`, and its `when`.

The `input` is the zod schema of what the call takes, which the [control API](control-api/README.md) checks a body against. The `when` is the phases the call acts in and the states that hold it back. `COMMANDS` in `commands/list.ts` lists them.

`actionsFor` in `src/control/actions.ts` reads each command's `when` against the session, the connection, the phase, the setup state, the sign-in state, and the session limit that is reached.

`use-config-value` shares the `when` of `limits`, and `api-key` the `when` of `setup`, so each acts when the call it belongs to does.

- `call` runs a command only while its action acts, and otherwise returns the reason as its error, so the control API replies 400 with it. No part checks its own action. The `setup` command checks it again once its check ends, since the connection may have changed during the wait.
- In a `ready` session, `connect`, `main-menu`, `start`, `setup`, and `sign-in` act in `idle`, `stop` in `running` and `paused`, `pause` in `running`, and `resume` in `paused`. `limits`, `keep-sign-in`, and `quit` act in every phase.
- `start`, `limits`, `setup`, and `sign-in` act only with the `agent` connection. They refuse with "No connection is chosen" under `none`, and with "The MCP client plays the turns" under `mcp`. `main-menu` refuses under `none` too.
- `start` acts only with a setup applied, and refuses with "No setup is applied" otherwise. It also refuses while a [session limit](limits.md#session-count) is reached, with the limit as its reason.
- While a setup is checked, `connect`, `main-menu`, `start`, `setup`, and `sign-in` don't act, so none races the check.
- While a sign-in waits, `connect`, `main-menu`, `setup`, and `sign-in` don't act, since a setup check reads the plan's tokens and a second sign-in replaces them.
- A switch of the connection waits for both, so a check or a sign-in never ends on a connection other than the one it started on.
- While the session is `launching`, only `quit` and `keep-sign-in` act, so a closed stdin or a control API that can't start still stops the bridge. While it is `quitting`, nothing acts, so a second quit is refused with "The bridge is quitting".
- The bridge's own stops, from a quit, the turn count, a turn, and the game's end, read only the phase, so a quit stops the run after it sets the session.
- `actions` covers only the commands. The [reads](README.md#reads) change nothing, so they have none. The console's Enter, `h`, and Ctrl+C keys aren't calls, and stay the console's own.

## Decisions

| Decision | Reason |
| --- | --- |
| `call` checks each command's entry in `actions`, in place of each part's own check | A button that a front end draws as on and the command behind it read one rule, so they can't disagree. The reason a command refuses is the reason the front end shows |
| `actions` is a record by call name, not a list | A front end looks up the call it draws, and the type makes sure every call has an entry |
| Each command declares its own `when`, in place of one table of rules | A new command is one file, and the rule a front end draws and the call it makes sit beside each other. Two commands that act together share one `when` by reference, so they can't drift |
