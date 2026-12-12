# Window link status

Show in the window's header when the game or the model can't be reached, so a run that waits doesn't look stuck. Part of [phase 3](README.md).

## Tasks

1. **Model link in the status.** The status names a model call that failed and waits to call again, with the provider's reason and the time of the next call. The next answer clears it, and so does a stop.

   The status already names the game link. Commit: `feat(core): name a failed model call in the status`.
2. **Link line.** Under the header's fields, a line in the warning color says what can't be reached: the game, while its tuner is disconnected, or the model, with its reason and the time of the next call.

   Both show at once when both are down, and the line is gone while both answer. Commit: `feat(core): show the game and model links in the bridge window's header`.

## Done when

In a running game, closing the game shows the game's line within a few seconds, and opening it again clears the line. A model call that fails, such as with the network off, shows the model's line with the time of the next call, and the next answer clears it.

## Record

- [design/core/bridge-window/status-view.md](../../design/core/bridge-window/status-view.md): the link line and what it says.
- [design/core/bridge-window/control/README.md](../../design/core/bridge-window/control/README.md): the failed model call in the status.
