# Runs

How **Start**, **Stop**, and **Quit** start, end, and resume runs, while the bridge stays open between them. Part of the [bridge window](README.md).

## Start and stop

`createControl` in `src/control/runs.ts` starts and stops the runs, as the [control layer](control.md) does for each call.

A run is one press of **Start**, from start to stop. No run starts at launch, as the [launch order](launch.md#order) says, except where nobody can press **Start**. When a run stops, the bridge stays open, still connected to the game.

**Start** builds a new turn signal for the chosen model, sets the run's spend to zero, and calls `SentientSystems_Resync()`.

A start plays the [applied setup](setup.md#applied-setup) and asks nothing, so a start after a stop plays the same model. With none, a start refuses, as the [actions](control.md#actions) say. To play another model, apply another setup between runs, with the console's `e` key.

The resync runs only when the game is already connected. On the first start, the connect runs it instead.

The resync prints `AGENT_TURN` for the turn in progress, so the agent picks up where the last run left it, as a restart of the bridge does. **Start** is the same button for a first start and a resume.

**Stop** ends the run as the [stop key](../../agents/turn-loop/stopping.md) does, also while it is [paused](../../agents/turn-loop/stopping.md#pause). It aborts the model call, waits for the Lua command in progress, and sends no end turn. The tuner connection stays open. A spending limit, the [turn count](limits.md), or a plan's usage limit ends the run the same way.

**Quit** in the tray menu stops the run and then exits, before the run goes idle, as the [control layer](control.md#calls) says. Closing the window doesn't stop anything.

## Decisions

| Decision | Reason |
| --- | --- |
| A run is one press of **Start**, and the run spending limits count one run | The bridge now stays open between runs, possibly for days. A limit for one start of the bridge would stop runs the user started much later |
| A start plays the applied setup and asks nothing | The setup changes only through `applySetup`, so a start in the window and one in the console play the same model. A start that asked would hold the window's request on a question in the terminal |
| The bridge stays open, still connected, after a run stops | **Start** resumes without a restart or a new tuner connection, and the resync already finds the turn in progress |
