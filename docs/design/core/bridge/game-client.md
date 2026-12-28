# Game client

How the rest of the bridge reaches the game: `GameClient` in `src/game/client.ts`, which wraps the [tuner client](tuner-client.md). Part of the [bridge](README.md).

`GameClient` holds one `TunerClient` and passes on its `connected`, `disconnected`, and `output` events. It runs each call in the core mod's state, `SentientSystemsCore_UI`, which `CORE_STATE` names. The front-end calls are [menu steps](#menu-steps) in other states.

Every call names a core mod function and its arguments, such as `call("SentientSystems_GetState", [playerID], STATE, "state")`, and the game client writes the [Lua text](#lua-text). No other file writes a core mod call as text.

- **Reads.** `call(name, args, schema, what)` reads JSON that the core mod keeps in its [stash](../mod/json.md#stash).

  It sends `SentientSystems_Stash(<call>)`, reads the piece count, sends `SentientSystems_PrintPiece(<n>)` for each piece, and joins the pieces with nothing between them. A `zod` schema checks the JSON and gives it its type.

  Every failure comes back as `{ ok: false, error }`, with what went wrong: a missing core mod, a timeout, a Lua error, invalid JSON, or each field that doesn't match the schema. `what` names the JSON in the error, such as `state`.
- **Printed lines.** `lines(name, args)` runs a call and returns the lines it printed, for the version, seat claim, and resync calls in `src/connect.ts`. A failure throws.
- **Game check.** `answers()` sends an empty command and says whether the game answers, for the [wait after a failed call](../../agents/game-load.md). A Lua error counts as an answer, and a missing core mod state or a timeout doesn't.
- **Failure text.** `explainFailure(error, request, retry)` turns a failed call into text that says what to do, for a missing core mod state, a timeout, a Lua error, or any other failure. `retry` follows only a missing state or a timeout, which may pass.
- **State list.** `forgetStates()` drops the tuner client's [state list](tuner-client.md#state-list), on a load that keeps the socket.

## Menu steps

`client.menu`, a `GameMenu` from `src/game/menu.ts`, holds the Lua that sets up and starts a game from the front end, before the core mod's state exists. The [preset script](../../testing.md#presets) calls each step and logs what it returns. The calls are in [findings/lua/front-end/](../../../findings/lua/front-end/README.md).

- **Main menu.** `isUp()` says whether the game lists the `MainMenu` state. A game that doesn't answer, as during the boot, isn't up.
- **Setup.** `coreModOn()` says whether Sentient Systems Core is on. `setAutosave(autosave)` sets and saves the autosave options. `setUp(preset)` writes the preset's values, reads each back, and returns each one the game changed.
- **Host.** `host()` turns on auto-start and hosts the game.
- **Terms screens.** `acceptCopyright()` and `acceptLegal()` accept a screen and return the word the Lua printed, such as `accepted`. A screen that isn't up returns `closed`.

## Lua text

`luaCall(name, args)` in `src/game/lua.ts` writes a call's text. Each argument is a `LuaValue`: a number, a boolean, `null` or `undefined` for `nil`, text, a list, or a record.

- Text is quoted, and each quote, backslash, and control character in it is escaped as `\ddd`, because Lua 5.1 has no `\u` escape.
- A record leaves out an undefined field. A key that isn't a Lua name goes in brackets, so `{ 0: "A" }` is written `{ [0] = "A" }`, as the policy slots need.

## Decisions

| Decision | Reason |
| --- | --- |
| The rest of the bridge takes a `GameClient`, not a `TunerClient`, and lint refuses any import of `src/tuner/` outside `src/game/` | The Lua state, the error text, and how the printed lines are read live in one module, so a caller can't get them wrong. The [lint rule](../../../rules/code/lint.md) keeps it that way |
| `explainFailure` lives in the game client, not in `src/errors.ts` | Its text depends on the tuner client's error classes, so it stays beside the only code that calls the tuner client |
| Callers pass a function name and its arguments, never Lua text | One function quotes all text, so no call can let text break out of its string, and the rest of the bridge never writes Lua |
| The front-end Lua stays in the bridge, as menu steps | The core mod adds nothing to the front end, and the terms screens come up before any game exists. The check that the core mod is on can't run inside it either |
| The client holds the queue of stash reads | The mod keeps one stash, and the queue belongs to the client whose reads share it |
