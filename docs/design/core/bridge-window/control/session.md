# Session and game link

The bridge session and the game link in the status, apart from the run's phase. Part of the [control layer](README.md).

The status holds the bridge session and the game link apart from the run's phase, because each changes on its own. The game can drop during a run, and a quit can come in any phase.

- **Session.** It is `launching` until `ready()`, once the front end attaches. The console is attached before its setup, as the [launch order](../launch.md#order) says, since a setup applies only after that. The window is attached once the control API listens, before the `READY` line. A second `ready()` does nothing.
- The session is `quitting` from a `quit()`, and from the start of a stop that exits the bridge. It never goes back to `ready`.
- **Game link.** It is `connected` between the tuner client's handshake and the next disconnect, from the client's `connected` and `disconnected` events, and `disconnected` the rest of the time.
- The link changes nothing in a run. A run that starts while the game is away waits for it, as [runs.md](runs.md) describes.

## Decisions

| Decision | Reason |
| --- | --- |
| The session and the game link are fields apart from the phase | A run can play while the game drops or the bridge quits. One phase for all three would need a value for each mix of them |
| The session is `launching` until the front end is attached | A front end that isn't attached yet can't act on the status, so a status from before then says so in place of `ready` |
