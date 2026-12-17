# Session store

The one place that holds the session's state and sends the status when it changes. Part of the [control layer](README.md).

## State and status

`sessionStore` in `src/control/session-store.ts` holds the session's state: the [session](session.md), the [game link](session.md), the [model wait](session.md#model-link), the [connection](session.md#connection), the [MCP server state](session.md#mcp-server-state), the run's phase, the turn, the [sign-in state](setup.md#sign-in), whether a setup is being checked, and the [applied setup](setup.md#applied-setup).

The same file holds `SessionStatus` and the types of its fields, so the front ends and the page import the status from it.

The status that `status()` returns is a view of that state, built on each read:

- The setup state comes from the check and the applied setup, and the model and the run mode from the applied setup.
- The [actions](actions.md) come from the rest of the status.
- The [limits](limits.md#status) and the log level come from their own parts, which the store reads.

The run's working parts stay out of the store, since no front end reads them: the turn signal, the spend when the run started, the held API keys, and the stop and the exit in progress.

## Changes

- `set(patch)` merges a change into the state and sends the status once. A patch that changes no field sends nothing, so a caller that reports the same value again, such as the runner's model wait, needs no check of its own.
- `refresh()` sends the status for a part that the store reads, such as the limits, after it changes.
- `batch(run)` sends one status for every change inside `run`. A switch to MCP sets the connection and starts the server, which sets its state, and the front end sees both in one status.
- `status(patch)` gives the status that a patch would make, and changes nothing. A call reads it to check an action before it sets the state, as `applySetup` does once its check ends.
- `listen(listener)` sends each status until the call it returns stops it.

A call that changes several fields sets them in one patch, so it sends one status.

## Decisions

| Decision | Reason |
| --- | --- |
| The status lives in one store, and each change goes through `set` | A change kept in a loose variable sent nothing until a call sent the status by hand. A call that forgot left the window and the console behind until the next change |
| The store holds the state, and the status is a view of it | The applied setup holds the runner, which no status can carry, and three fields of the status come from it. The actions come from the rest, so a stored copy could disagree with the fields it comes from |
| `set` sends at once, not a microtask later | A front end and a test see each change in the order the calls make them, and `status()` always matches the last status sent. A call that changes several fields passes them in one patch, and `batch` covers a change that another part makes |
| A patch that changes nothing sends nothing | The runner reports its model wait on each call, and the core mod sends the turn with each event. One check in the store replaces one in each caller |
| The MCP server sets its state in the store, and the limits keep theirs | The server reports each state it reaches, so the store holds it as a field, and the server can start after the store. The limits change on each model call, so the store reads them on each status and holds no stale copy |
| The status types live beside the store | The store holds the state that the status shows, so one file says what each field is and how it changes. The page imports only the types, and its bundle drops them |
| The run's working parts stay out of the store | No front end reads them, and a run creates and drops them. Kept beside the run, they don't make the state wider than the status needs |
