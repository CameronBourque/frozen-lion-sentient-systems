# Window link status

Show in the window's header when the game or the model can't be reached, so a run that waits doesn't look stuck. Part of [phase 3](README.md).

## Tasks

1. **Model link in the status.** The status names a model call that failed and waits to call again, with the provider's reason and the time of the next call. The next answer clears it, and so does a stop.

   The status already names the game link. Commit: `feat(core): name a failed model call in the status`.
2. **Link line.** Under the header's fields, a line in the warning color says what can't be reached: the game, while its tuner is disconnected, or the model, with its reason and the time of the next call.

   Both show at once when both are down, and the line is gone while both answer. The status summary's **Links** part lists the links that are down, so the console's header can show them later, and the line reads it. While the run is paused, the model's line says the call waits for the resume.

   The line shows with MCP too, so the MCP header's **Game** field goes, and it shows **Turn** alone. Commit: `feat(core): show the game and model links in the bridge window's header`.

## Done when

In a running game, closing the game shows the game's line within a few seconds, and opening it again clears the line. A model call that fails, such as with the network off, shows the model's line with the time of the next call, and the next answer clears it.

## Record

- [design/core/bridge-window/page/header.md](../../design/core/bridge-window/page/header.md): the link line and what it says.
- [design/core/bridge-window/control/session.md](../../design/core/bridge-window/control/session.md#model-link) and [control/README.md](../../design/core/bridge-window/control/README.md): the failed model call in the status.
- [design/agents/turn-loop/failure-handling.md](../../design/agents/turn-loop/failure-handling.md#passing-failures): the wait in the status, and none for the Agent SDK.
- [design/core/bridge-window/control/status-summary.md](../../design/core/bridge-window/control/status-summary.md): the links part that the header's line reads.
