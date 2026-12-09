# Runs

How **Start**, **Stop**, and **Quit** start, end, and resume runs, while the bridge stays open between them. Part of the [bridge window](README.md).

## Start and stop

`createControl` in `src/control/runs.ts` starts and stops the runs, as the [control layer](control.md) does for each call.

A run is one press of **Start**, from start to stop. When a run stops, the bridge stays open, still connected to the game.

**Start** builds a new turn signal for the chosen model, sets the run's spend to zero, and calls `SentientSystems_Resync()`.

A start with no [applied setup](setup.md#applied-setup) asks the [picker](../picker.md)'s questions. A start after a stop, or with a setup applied, first asks whether to use the same model or pick a new one. A new pick asks the [picker](../picker.md)'s questions, as at startup. Without a terminal to ask in, the run keeps the model.

The resync runs only when the game is already connected. On the first start, the connect runs it instead.

The resync prints `AGENT_TURN` for the turn in progress, so the agent picks up where the last run left it, as a restart of the bridge does. **Start** is the same button for a first start and a resume.

**Stop** ends the run as the [stop key](../../agents/turn-loop/stopping.md) does, also while it is [paused](../../agents/turn-loop/stopping.md#pause). It aborts the model call, waits for the Lua command in progress, and sends no end turn. The tuner connection stays open. A spending limit, the [turn count](limits.md), or a plan's usage limit ends the run the same way.

**Quit** in the tray menu stops the run and then exits, before the run goes idle, as the [control layer](control.md#calls) says. Closing the window doesn't stop anything.

## Decisions

| Decision | Reason |
| --- | --- |
| A run is one press of **Start**, and the run spending limits count one run | The bridge now stays open between runs, possibly for days. A limit for one start of the bridge would stop runs the user started much later |
| A start after a stop asks whether to keep the model | A run is often a resume of the last one, so the model stays one key away, and the picker is still there for a change |
| The bridge stays open, still connected, after a run stops | **Start** resumes without a restart or a new tuner connection, and the resync already finds the turn in progress |
