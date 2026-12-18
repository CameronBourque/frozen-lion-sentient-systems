# Game client

How the rest of the bridge reaches the game: `GameClient` in `src/game/client.ts`, which wraps the [tuner client](tuner-client.md). Part of the [bridge](README.md).

`GameClient` holds one `TunerClient` and passes on its `connected`, `disconnected`, and `output` events. It runs each call in the core mod's state, `SentientSystemsCore_UI`, which `CORE_STATE` names. The preset's menu calls still use the tuner client, as [tech-debt/game-calls.md](../../../tech-debt/game-calls.md) says.

- **Reads.** `call(call, schema, what)` reads JSON that the core mod keeps in its [stash](../mod/json.md#stash).

  It sends `SentientSystems_Stash(<call>)`, reads the piece count, sends `SentientSystems_PrintPiece(<n>)` for each piece, and joins the pieces with nothing between them. A `zod` schema checks the JSON and gives it its type.

  Every failure comes back as `{ ok: false, error }`, with what went wrong: a missing core mod, a timeout, a Lua error, invalid JSON, or each field that doesn't match the schema. `what` names the JSON in the error, such as `state`.
- **Printed lines.** `lines(call)` runs a call and returns the lines it printed, for the version and resync calls in `src/connect.ts`. A failure throws.
- **Game check.** `answers()` sends an empty command and says whether the game answers, for the [wait after a failed call](../../agents/game-load.md). A Lua error counts as an answer, and a missing core mod state or a timeout doesn't.
- **Failure text.** `explainFailure(error, request, retry)` turns a failed call into text that says what to do, for a missing core mod state, a timeout, a Lua error, or any other failure. `retry` follows only a missing state or a timeout, which may pass.
- **State list.** `forgetStates()` drops the tuner client's [state list](tuner-client.md#state-list), on a load that keeps the socket.

## Decisions

| Decision | Reason |
| --- | --- |
| The rest of the bridge takes a `GameClient`, not a `TunerClient` | The Lua state, the error text, and how the printed lines are read live in one file, so a caller can't get them wrong |
| `explainFailure` lives in the game client, not in `src/errors.ts` | Its text depends on the tuner client's error classes, so it stays beside the only code that calls the tuner client |
| The client holds the queue of stash reads | The mod keeps one stash, and the queue belongs to the client whose reads share it |
