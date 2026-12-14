# Phase 3: window header steps

The finished steps of [phase 3](../README.md) that build on the header of the [window main screen](window-screens.md#window-main-screen). The step table's `#` column sets their order.

## Window link status

Pull request: feat(core): show the game and model links in the bridge window.

It showed in the window's header when the game or the model can't be reached, so a run that waits doesn't look stuck.

- **Model wait.** The status names a model call that failed on a passing failure and waits to be made again, with the call's reason and the ISO time of the next call. The model client runner reports it before each wait and clears it when its retries end, by an answer, a failure, a load, or a stop.
- **One clear.** The runner clears the wait where its retries end, not on a stop, so a load, which stops no run, clears it too. A clear with no wait sends no status, since the runner clears after every model call.
- **Links part.** The status summary's **Links** part lists the links that are down, the game first, in place of its game field. The model's part says whether a pause holds the call, and the console's header can read the same list later.
- **Link line.** Under the header's fields, a gold line for each link that is down: the game while its tuner is disconnected, and the model with its reason and the time of the next call.

  A paused run's line says the call waits for **Resume**. The lines are a live region, replaced only when their text changes.
- **MCP header.** The line shows with MCP too, so the MCP header dropped its **Game** field and shows **Turn** alone.
- **Agent SDK.** The Agent SDK keeps its own retries, which the bridge doesn't see, so its waits never show.
- **Live check.** On 2026-12-14, with `gpt-6.2-sol` on a ChatGPT plan, the game's line showed before the game started and cleared once the bridge connected.

  With the network off during a turn, the model's line showed with the time of the next call, and it cleared once the network was back and the call answered.

Where the results live:

- The model wait is in [control/session.md](../../../design/core/bridge-window/control/session.md#model-link), and the wait in the retries is in [failure-handling.md](../../../design/agents/turn-loop/failure-handling.md#passing-failures).
- The **Links** part is in [status-summary.md](../../../design/core/bridge-window/control/status-summary.md), and the link line and the MCP header are in [page/header.md](../../../design/core/bridge-window/page/header.md#link-line).
