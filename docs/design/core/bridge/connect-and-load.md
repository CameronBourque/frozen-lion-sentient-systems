# Connect and load

What the bridge does with the core mod's lines, on each connect, and on each load. Part of the [bridge](README.md).

- **Tagged lines.** `src/events.ts` turns the core mod's [tagged lines](../mod/lines/README.md#tagged-lines) into typed events, such as `{ type: "turn", playerId: 0 }`. `readLine` in the same file strips the state name from a line, parses it, and logs the event. `src/main.ts` passes each `output` line to it.

  A line without the tag comes from the game or another mod, and the bridge ignores it. A tagged line with an unknown kind or bad arguments gets a warning in the log. An [`ERROR` line](../mod/lines/errors.md#errors) becomes a `core_error` record at the `error` level, with `handler`, `message`, and `traceback` fields.

  The bridge undoes the core mod's escapes, a backslash, a newline, and a percent sign, splits the text at the `stack traceback:` line, and cuts each path to start at `Sid Meier's Civilization VI\`.

  The cut covers both the `My Games` folder and the game's install folder. The core version line comes back in the lines of the game client's `lines()` call, not as an `output` event.
- **Resync on connect.** When the bridge starts or reconnects, it asks the game whose turn it is. After the version call, `src/connect.ts` calls `SentientSystems_Resync()`, which prints the [turn and session signals](../mod/lines/turns.md#resync) that are due, or that no agent player is left.

  Before the resync, the bridge calls `SentientSystems_SetSeatClaim()`. It sets the [seat claim](../../architecture/agent-players.md#seat-claim) if a run goes on and clears it if none does. The resync names only agent players, so core must know about your seat first.

  If the version call fails, the seat claim and the resync are skipped, since they would fail the same way. Events cover everything after that. Without this step, a bridge restart in the middle of a turn misses the turn-start event.
- **Memory on connect.** After the version call, `readCheckpoints` in `src/memory/checkpoints.ts` reads the game's [checkpoint IDs](../mod/game.md#checkpoint-id) and logs them, as [logs.md](logs.md) says. A load resets the socket, so this covers each load, and the saves that the bridge missed.

  The same read gives the folder for the [memory snapshots](../../memory.md#snapshots). `src/memory/snapshots.ts` makes it, and checks that the bridge can write there.

  With the IDs, `check` in `src/memory/agent-memory.ts` [restores the agents' memory](../../memory.md#restore) if it doesn't fit the game, and makes the missed snapshots. It runs before the resync, and again on each `GAME_READY`.

  When the read fails, the bridge warns, keeps the memory, and goes on with the resync.
- **Snapshot on a save.** On the [save line](../mod/lines/README.md#save-line), the same file copies the agents' memory as [memory.md](../../memory.md#snapshots) says, before the bridge reads another line. A copy that fails logs a `snapshot_failed` warning, and the game goes on.
- **Load reset.** `src/game-load.ts` handles the [load signal](../mod/lines/load-and-end.md#load-signal). On `LOAD_READY` and the [exit line](../mod/lines/load-and-end.md#exit-line), the bridge starts a new log file, as [logs.md](logs.md) describes. On `GAME_READY` and the exit line, it drops the client's state list with `forgetStates()`, so the next command lists the states again.

  On `LOAD_READY`, it also empties the bridge window's [feed](../bridge-window/page/feed/README.md), so the feed starts where the game's log file does.

  `src/main.ts` passes the handler to `readLine` as `chooseLogFile`, which runs before the line is logged, so the line that starts a file is its first. Both lines also cancel any agent turn. When the line starts a new game, the bridge runs the [log cleanup](log-cleanup.md) on the next connect.
- **Version check on connect.** The bridge and the core mod share one version and release together. When the bridge connects, `src/connect.ts` calls `SentientSystems_GetVersion()` in the core mod's state, and the bridge logs the version. For now it only logs it.

  A failure, such as the core mod's state missing at the main menu or the game not answering during a load, logs a warning that says what to do, and the next connect tries again.

  On a mismatch, the bridge offers an update as a control layer action, so the console and the window both ask the user. It picks the GitHub release that matches the core mod, or if that release is missing, the newest release with the same MAJOR version.

  Once the user agrees, the update lands as [distribution.md](../../distribution.md#updates) says, and the bridge restarts on the new version. Resync on connect makes the restart safe in the middle of a session. Feature mod checks are in [versioning.md](../../versioning.md#runtime-checks).

## Decisions

| Decision | Reason |
| --- | --- |
| Resync and version check when the bridge connects | A restart can miss events, and the mod and bridge update separately |
| The bridge offers an update to the mod's version as a control layer action | Nontechnical users should not install updates by hand. A matching version beats the latest one. Only the bridge knows the core mod's version, and an action shows in the console and the window alike |
| The bridge reads a tagged line from any Lua state | A list of allowed states would need upkeep for each new script. Anything else the bridge needs goes into a tagged line where it can. An untagged game line that the bridge must read is an exception |
| A tagged line that doesn't parse logs a warning | A core mod newer than the bridge, or a Lua bug such as a `nil` player ID, shows in the log. Without it, an agent would never act and nothing would say why |
| Paths in a Lua error start at the game's folder, at every log level | The part cut off is always one of two known folders, so it doesn't help debugging, and it holds the user's name. If the level changed what an error record holds, one event would look different in two logs |
| A failed call on connect logs a warning, and the bridge keeps running | The core mod's state is missing at the main menu, and the game doesn't answer during a load. A load resets the socket, so the next connect runs the calls again with no retry loop of its own |
