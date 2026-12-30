# Stopping

How you stop an agent with the stop key, a turn count, or spending limits, how it resumes, and how a run pauses. Part of the [turn loop](README.md).

Every model call costs money, so you can stop the agent at any moment, and spending limits stop it for you. A run is one press of `s` in the [console](../../core/bridge-window/console/README.md) or **Start** in the [bridge window](../../core/bridge-window/control/runs.md), or one start of a bridge that reads no keys.

Each way below stops the run. When the console reads keys, the bridge then stays open, still connected to the game. Otherwise, without a terminal, it exits with code 0, as [launch.md](../../core/bridge-window/launch.md#without-a-terminal) says.

The bridge stops a run in these ways:

- **Stop key.** Press Ctrl+C in the bridge's console. The bridge aborts the model call in progress, waits for the Lua command in progress, logs `stopped`, and exits with code 0, in a terminal too. It sends no end turn, so the game waits on the agent's turn.

  Each running turn logs `turn_cancelled`, as a turn does when a [game loads](../game-load.md), and no new turn starts. Ctrl+C while a run stops, by any cause, exits at once with code 1. The console's `x` key stops the run the same way and keeps the bridge open, and `q` stops it and exits.
  Every stop also [closes the leader screens](answer-turns.md#with-no-answer) that wait on an agent outside its turn, with no answer, so the round goes on.
- **Turn count.** `turnsPerSession` in `limits` in the [config file](../../core/bridge/settings.md) stops the run the same way once the agents end that many turns in the session.

  Live tests use it to play a fixed number of turns, with `--end-turn-only` when the check needs no model. See [runners](README.md#runners).

  The count covers every agent's turns since the bridge started, across runs. A turn ended with force counts, and a skipped or stopped turn doesn't.

  A count set in the [bridge window](../../core/bridge-window/control/limits.md) or the console's **Limits** menu counts from when it is set instead, as [bridge-window/control/limits.md](../../core/bridge-window/control/limits.md#session-count) says.
- **Spending limits.** `limits` in the [config file](../../core/bridge/settings.md) caps the tokens of model calls, their cost in dollars, or both, for each turn and for the [session](../../core/bridge-window/control/limits.md#session-count). The bridge window and the console can [override](../../core/bridge-window/control/limits.md) them until the bridge exits. A cost limit needs the model's price in the config file.

  A turn that reaches its limit ends like a turn that hits any other limit. A session that reaches its limit stops the run as the stop key does, and no run starts until the limit goes up.

  `src/agents/spend.ts` adds each call's input and output tokens, and its cost at `model.price`, to the turn's total and the session's. The loop checks the totals after each model call, so a limit is reached at or above its value, and the last call can go past it. The reply's tool calls don't run.

  When a call reaches a session limit and a turn limit at once, the session limit wins, because a forced end turn would only start the next turn. The turn logs `turn_stopped`, and the run stops.

  A [plan's usage limit](../../core/run-modes/subscription-token.md) stops the run the same way, because every later call fails until the plan resets.
- **A stopped turn.** Any turn that stops without an end turn, or throws, stops the run too, such as a failed model call or a state that can't be read.

  The game waits on the agent, so no turn signal would come to play the turn again, and the run would never end. A cancelled or skipped turn doesn't stop it. Neither does a turn that fails or reaches a turn limit while it is cancelled, since the cancel can cause both.

- **Game over.** A [game over line](../../core/mod/lines/load-and-end.md#game-over-lines) stops the run as the stop key does: on `GAME_OVER`, or on `NO_AGENTS_LEFT` once every agent player in the game is defeated. No turn signal would come after either one, because the game pauses on its end screen or has no agent left to play.

  One agent's defeat [ends only that agent's turn](turn-signal.md#a-defeated-agent), since the run plays every agent. A run that starts after the last defeat stops at once, because the resync prints the line again.

  After a `GAME_OVER`, the `final` [metrics lines](../../evaluation/metrics-line.md#turns-and-failures) say who won and how. A game load forgets it, since the loaded save may come before the end.
- **Exit line.** Without a terminal, the [exit line](../../core/mod/lines/load-and-end.md#exit-line) stops the run as the stop key does, and the bridge exits. Nobody is there to load another game, so no turn signal would come. The turns cancel first, so the stop writes no final metrics.

  When the console reads keys or the window drives the bridge, the exit line only cancels the turns, as a [game load](../game-load.md) does, and the run plays on in the next game loaded.

Every stop logs the run's total tokens, and its cost when the model has a price, on the `stopped` line.

When a turn stops the run, the `stopped` line points to the turn's `turn_stopped` or `turn_failed` warning instead of repeating its reason, so the reason appears once in the log.

To resume, press `s` in the console, or start the bridge again once it has exited. Each start calls the resync, and on a new bridge [resync on connect](../../core/bridge/connect-and-load.md) does. It prints `AGENT_TURN` for the active turn, and the agent reads the state, which already holds the actions it took before the stop.

The limits start at `-1`, so there is no limit until you set one. When a setup is applied, the bridge warns when no spending limit is set, and for each cost limit when `model.price` has no input or output price. The smoke test's measured tokens and cost per turn are a guide.

## Pause

A pause keeps the run, where a stop ends it. The run's spend and its turn count carry on after the resume.

`src/agents/pause.ts` makes the run's pause. The [control layer](../../core/bridge-window/control/README.md) holds its switch, and each turn of the run reads it through the loop context.

The control layer's `pause` command turns it on and its `resume` command turns it off, and the phase shows `paused` between them. A stop turns it off once the turns end, so the next run starts unpaused.

While the run is paused, the agent loop starts no new step:

- `play` in `src/agents/turn-signal.ts` waits before a turn starts, answer turns too,
- `beforeStep` in `src/agents/runners/shared.ts` waits before each model call and each tool call,
- the model client runner waits again after a wait for a [passing failure](failure-handling.md#passing-failures), before it calls the model again.

A model call in progress finishes, and its spend counts. A stop ends each wait, and the turn is cancelled as the stop key cancels it.

The [turn clock](failure-handling.md) stands still too, so the time in a pause never counts toward `turnMinutes`, and a pause never ends a turn with force. On the resume, the clock counts on from the time it had left.

## Decisions

| Decision | Reason |
| --- | --- |
| A pause holds the run at its next step, and lets a model call in progress finish | An aborted call still costs its tokens, and the agent would make it again after the resume. The step after it waits, so a pause spends at most the call in progress |
| A pause stops the turn clock | A turn paused while the user sets limits would reach `turnMinutes` and end with force, and the evaluator would count a `turn_forced` that the model never caused |
| The core mod says when no agent is left, and the bridge keeps no list of defeated agents | The bridge knows only the agents that have played in this run, so it would stop while one that has yet to play still lives |
| A game over stops the run | The game pauses on its end screen, so the bridge would wait for a turn that never comes. A game's end is a valid end to a test playthrough, and the final metrics record it |
| The exit line stops the run only without a terminal | With no terminal, nobody loads another game, so a run with no turn count would wait forever. A person at the console or the window may load another game, and the run plays on there |
| The stop key aborts the model call and sends no end turn | Stopping costs nothing more, and the turn resumes from the state when the next run starts |
| The stop key cancels a turn the way a game load does | Both end the turn with no end turn and wait for the Lua command in progress, so they share one abort signal, and its reason picks the log text |
| The turn count counts every agent's turns, not each agent's own | One agent plays in phase 2, and a live test wants a fixed amount of play, so one count stops one run |
| Ctrl+C while a run stops exits with code 1 | It may cut off a Lua command, so a script that starts the bridge can tell it apart from a clean stop |
| The session spending limit counts one session of the bridge, not one game | A game outlives restarts, so a total per game needs stored totals. Each call's cost is already in the log. [core/bridge-window/control/limits.md](../../core/bridge-window/control/limits.md#decisions) says why the count spans runs |
| Spending limits in tokens, dollars, or both, with no limit to start | Users pay in dollars, but neither the AI SDK nor the providers' model lists give a price, so a dollar limit needs a price that the user enters. A token limit needs nothing |
| `-1` means no spending limit, not a blank string | A user who quotes a limit gets an error that says to drop the quotes. A blank string would make a quoted number look valid. Every check goes through `src/unset.ts`, which skips `-1` |
| The loop checks the spend after each model call, not before | A call's tokens are known only once it answers, so a run can go past its limit by at most one call |
| A reply at a spending limit runs none of its tool calls | The limit means the agent should stop acting. The forced end turn or the stop ends the turn the same way whatever the reply held |
| Every stopped turn stops the run | The game waits on the agent, and nothing but a new start's resync would play the turn again. The `stopped` line and the status show the problem at once, where a run waiting for a turn signal hides it |
| A run stopped by a turn names the turn's warning on its `stopped` line, not the reason | The `turn_stopped` warning holds the reason, and the evaluator reads it there. Two warnings with the same long reason read as two problems |
| The warnings come after the picker | The picker may fill in `model.price`, so a cost limit can only be checked once the model is chosen |
