# Runs

How **Start**, **Stop**, and **Quit** start, end, and resume runs, while the bridge stays open between them. Part of the [control layer](README.md).

## Start and stop

`runCalls` in `src/control/runs.ts` starts and stops the runs, as the [control layer](README.md) does for each call. It takes the core mod's events too, so it sets the turn in the status, and the runner reports each agent's [model wait](session.md#model-link) through it.

A run is one press of **Start**, from start to stop. No run starts at launch, as the [launch order](../launch.md#order) says, except where nobody can press **Start**. When a run stops, the bridge stays open, still connected to the game.

**Start** builds a new turn signal for the chosen model, sets the [seat claim](../../../architecture/agent-players.md#seat-claim), and calls `SentientSystems_Resync()`. It keeps the session's counts, so the [session limits](limits.md#session-count) go on from the last run. The `stopped` line names what the run itself spent.

A start plays the [applied setup](setup.md#applied-setup) and asks nothing, so a start after a stop plays the same model. With none, a start refuses, as the [actions](actions.md) say. To play another model, apply another setup between runs, with the console's `e` key.

The claim and the resync run only when the game is already connected. If it isn't, the [connect](../../bridge/connect-and-load.md) runs them instead.

The resync prints `AGENT_TURN` for the turn in progress, so the agent picks up where the last run left it, as a restart of the bridge does. **Start** is the same button for a first start and a resume.

**Stop** ends the run as the [stop key](../../../agents/turn-loop/stopping.md) does, also while it is [paused](../../../agents/turn-loop/stopping.md#pause). It aborts the model call, waits for the Lua command in progress, and sends no end turn. The tuner connection stays open. A spending limit, the [turn count](limits.md), or a plan's usage limit ends the run the same way.

The stop clears the seat claim as it cancels the turns, so no new [request opens](../../../agents/turn-loop/turn-ends.md) for an agent after them. With no connection, the next connect clears it. If the call fails, a `seat_claim_failed` warning says so and the run still stops. At the main menu no claim is left, so nothing is logged.

When a turn stops the run, its `turn_stopped` or `turn_failed` warning holds the reason, so the `stopped` line points to that warning instead of repeating it.

**Quit** in the tray menu stops the run and then exits, before the run goes idle, as the [control layer](README.md#calls) says. Closing the window doesn't stop anything.

## Decisions

| Decision | Reason |
| --- | --- |
| A run is one press of **Start**, and the session limits count across runs | A stop and a new **Start** that reset the count would give the user a new budget each time. The bridge stays open between runs, possibly for days, so a limit set later counts from when it is set, as [limits.md](limits.md#decisions) says |
| A start plays the applied setup and asks nothing | The setup changes only through `applySetup`, so a start in the window and one in the console play the same model. A start that asked would hold the window's request on a question in the terminal |
| The run's event handler sets the turn | The resync replays the core mod's events through the run's handler. One handler then sees every turn, from the game or from the resync |
| The bridge stays open, still connected, after a run stops | **Start** resumes without a restart or a new tuner connection, and the resync already finds the turn in progress |
