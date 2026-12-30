# Session, links, and connection

The bridge session, the game and model links, and the connection in the status, apart from the run's phase. Part of the [control layer](README.md).

The status holds the bridge session and the links apart from the run's phase, because each changes on its own. The game can drop during a run, the model can fail its calls for minutes, and a quit can come in any phase.

`sessionCalls` in `src/control/session.ts` holds `ready()` and follows the game link.

- **Session.** It is `launching` until `ready()`, once the front end attaches. The console is attached before its keys, as the [launch order](../launch.md#order) says, since a setup applies only after that. The window is attached once the control API listens, before the `READY` line. A second `ready()` does nothing.
- The session is `quitting` from a quit, and from the start of a stop that exits the bridge. It never goes back to `ready`.
- **Game link.** It is `connected` between the tuner client's handshake and the next disconnect, from the client's `connected` and `disconnected` events, and `disconnected` the rest of the time.
- The link changes nothing in a run. A run that starts while the game is away waits for it, as [runs.md](runs.md) describes.

## Model link

`modelWaits` in the status lists each agent's model call that failed and waits to be made again, after a [passing failure](../../../agents/turn-loop/failure-handling.md#passing-failures), so a run that waits doesn't look stuck.

Each wait has the agent's `player` ID and `playerName`, the provider's `reason`, and `nextCall`, the ISO time the call goes out. The list is in the order of the player IDs, and empty while no call waits.

- **Set.** The model client runner reports each wait through `onModelWait` in the loop context, with its agent's player ID, before it sleeps. A wait after the agent's next failure replaces it, with the later time.
- **Cleared.** The runner clears its own agent's wait when the retries end: the call answers, a failure that isn't passing comes, the next wait would pass the time limit, or a load or a stop ends the wait.

  A failure stops the turn, and the [run stops](../../../agents/turn-loop/stopping.md), so the log's warning keeps the reason. A load cancels the turn, and the next turn's call shows its own wait.
- **Pause.** A pause during the wait holds the next call until the resume, and the wait stays with the time the wait ended. A front end reads the phase to say the call waits for the resume.
- **One for each agent.** An agent's report changes only its own wait, so another agent's call that answers clears none but its own. A clear with no wait sends no status.
- **Agent SDK.** The Agent SDK keeps its own retries, which the bridge doesn't see, so `modelWaits` stays empty in that run mode.

## Connection

The connection says who plays the turns: `agent`, the built-in agent, or `mcp`, an MCP client that the user prompts. It is `none` while the **Main menu** asks.

`connectionCalls` in `src/control/connection.ts` holds the calls that switch it, and starts and closes the MCP server with each switch.

- `connect(kind)` and `toMainMenu()` return `{ ok: true }`. The `connect` and `main-menu` [commands](README.md#calls) call them once their actions act. A choice of the connection that is already chosen changes nothing. Each switch logs `connection` with the new value.
- **Saved.** `connect` saves the connection through the [settings store](../../bridge/settings.md#settings-store) to the config file's `connection` setting, keeping its comments.

  The front ends' choices save, and the launch's connection doesn't, so `--end-turn-only` saves nothing. `toMainMenu()` saves nothing, so the saved connection is the last one chosen.

  A save that fails, such as on a read-only file, still switches, keeps the choice for the session, and logs a `setting_warning`.
- The setup, the runs, the limits, and the sign-in are the built-in agent's. With `mcp` or `none`, their [actions](actions.md) refuse with the reason.
- A switch keeps the applied setup. The **Main menu** is for switching the connection, and the setup has its own action, so the built-in agent plays the same setup when it is chosen again.
- **At launch.** The control layer starts on the front end's connection, before the front end is attached, as the [launch order](../launch.md#order) says. It logs `connection` when one is chosen, starts the MCP server with `mcp`, and saves nothing.

  Both front ends start on the saved connection, and on `none` with none saved, so the **Main menu** asks. The console starts on `agent` with `--end-turn-only`, whose run starts at launch with no menu. No flag chooses MCP: the **Main menu** does.

### MCP server state

`mcpServer` in the status says whether the [MCP server](../../mcp-server/transports.md) serves over HTTP. `mcpServer(port, toolContext, onChange)` in `src/control/mcp-server.ts` starts and closes it, for the [player that core picks](../../mod/game.md#player), and passes each state it reaches to `onChange`, which sets it in the [session store](session-store.md).

- It is `off` until the connection becomes `mcp`, then `starting`, then `serving` with the `url` and the [MCP configurations](../../mcp-server/configuration.md), or `failed` with the `reason`, such as a taken port.
- It goes back to `off` when the connection leaves `mcp`, and the server closes. The bridge closes it before it exits, so no request is cut off mid-reply.
- A close also clears the [seat claim](../../mcp-server/README.md) that the client's actions set. It sends the call at once, so a run started next sets its own claim after it.
- `connect` and `toMainMenu` return before the server starts or closes, and status events report each state.
- Each start and close runs after the one before, so a close frees the port before the next start listens on it. A start that a switch away overtook starts nothing, and a server that started after the switch closes without showing `serving`.
- A failed server stays `failed` while the connection is `mcp`. To try again, go back to the **Main menu** and choose MCP.

## Decisions

| Decision | Reason |
| --- | --- |
| The session and the game link are fields apart from the phase | A run can play while the game drops or the bridge quits. One phase for all three would need a value for each mix of them |
| The model link is the call that waits, not a state of the provider | The bridge learns of the provider only from its calls, so a failure that stops the run says nothing about the next one. The wait is what the user waits on, with a time it ends |
| Each agent has its own wait, though they all call the same provider | The agents play at the same time. One wait for all of them would clear when any agent's call answered, while another agent still waited |
| The model wait's next call is a time, not a countdown | A status is sent only when it changes. A front end counts down from the time, and a countdown in the status would go stale between statuses |
| The runner clears the wait itself, not the stop | Every way out of the retries ends the wait, a load too, which stops no run. One clear where the retries end covers each of them |
| The session is `launching` until the front end is attached | A front end that isn't attached yet can't act on the status, so a status from before then says so in place of `ready` |
| The connection is a field of the status, chosen while the bridge runs, not a launch flag | The user switches between the built-in agent and MCP from the **Main menu** without a restart. The actions read it from the status, as they read the phase |
| The setup, the runs, the limits, and the sign-in act only with the built-in agent | An MCP client plays its own turns, and the user prompts it, so the bridge spends nothing to limit. A run of the built-in agent at the same time would act on the same turn |
| The control layer starts and closes the MCP server, not the launch | The server's lifetime follows the connection, which the control layer holds. A server started at launch would hold its port while the built-in agent plays |
| A retry after a failed start goes through the **Main menu** | A choice of the connection that is already chosen changes nothing, with no exception. Both front ends return to the **Main menu** to switch, so a retry needs no call of its own |
| The control layer starts on the launch's connection, not a `connect` after it | `connect` refuses while the session is `launching`, as every action but quit does. A connection chosen before the front end attaches is a fact of the launch, so the front end's first status already shows it |
| A choice of the connection saves only with `save` | Only a choice that the user makes says who they want to play next. A launch flag such as `--end-turn-only` is for one launch, and would change the next launch if it saved |
| A switch of the connection keeps the applied setup | The **Main menu** switches who plays, and the setup has its own action. A setup lost on each switch would make the user pick the model again to switch back |
