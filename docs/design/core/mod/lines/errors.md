# Error lines

How a Lua error in an event handler, or a missing file, reaches the bridge as an `ERROR` line. Part of the [core mod lines](README.md).

## Errors

### Event handlers

`SentientSystems_CatchErrors(name, handler)` in `Scripts/SentientSystemsCore_Common.lua` returns the handler wrapped in `pcall`. Each event handler is added through it, such as `Events.PlayerTurnActivated.Add(SentientSystems_CatchErrors("OnPlayerTurnActivated", OnPlayerTurnActivated))`.

When the handler raises a Lua error, the helper prints `ERROR <handler> <message>` in its place. The functions the bridge calls, such as `SentientSystems_Resync()`, aren't wrapped, because the tuner already returns their errors to the call.

The game's Lua puts the stack trace in the error message, so the line carries the trace without the `debug` library, which UI states don't have. See [findings/lua/dialect.md](../../../../findings/lua/dialect.md#what-we-know-now).

The helper escapes each backslash as `\\`, each newline as `\n`, and each percent sign as `\p`. The whole error then arrives as one line, and the game's log doesn't read a `%` as a printf format code.

### Missing files

`SentientSystems_Include(name)` in the same file loads a file as `include` does. The scripts load every core mod file through it, except `SentientSystemsCore_Common`, which defines it.

When the game knows no file by that name, `include` returns an empty list and raises no error. The helper prints `ERROR include found no file named <name>` instead.

That happens when a file is added to the `.modinfo` and the game isn't restarted. See [findings/lua/contexts.md](../../../../findings/lua/contexts.md#the-core-mods-states).

## Decisions

| Decision | Reason |
| --- | --- |
| A file that `include` can't find prints an `ERROR` line | `include` returns an empty list with no error. The first sign would come later, as a call to a `nil` function, with nothing to say which file is missing |
| Event handlers report Lua errors as tagged `ERROR` lines | An uncaught error reaches the bridge only as an untagged game line, which it ignores. The bridge would wait for a turn signal that never comes, and nothing would say why |
| The error helper uses `pcall`, not `xpcall` with `debug.traceback` | The error message already holds the stack trace, and UI states have no `debug` library. `pcall` also passes the handler's arguments, so the helper needs no closure |
| The error helper escapes newlines and backslashes | The tuner sends each line of a print as its own line, and only the first one has the state's name. Without the escapes, the trace would arrive as untagged lines |
