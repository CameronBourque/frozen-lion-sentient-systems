# Failure handling

How the turn loop limits retries, actions, and time in a turn, ends a stuck turn with `force`, and waits out a model outage. Part of the [turn loop](README.md).

When an action fails, the agent gets the reason and decides again. The loop limits retries per action, actions per turn, and time per turn. When the loop hits a limit, it ends the turn with `force`, which skips the blockers that are left, so one stuck turn cannot stop a game.

An [answer turn](answer-turns.md#with-no-answer) at a limit closes its leader screens instead, since the agent already ended its turn.

The forced end logs `turn_forced` as a warning, with the limit's name in `limit`. It then logs the blockers it skipped as one `blockers_skipped` warning, and the units that needed orders as one `units_skipped` warning, from the list that the [end turn action](../../core/mod/actions/turn.md) returns. An empty list logs nothing.

A forced end can still fail, such as with a deal waiting or a game that doesn't answer. The turn then stops and logs `turn_stopped`, with the limit's reason and the failure, and the run stops. A restart plays the turn again.

`limits` in the [config file](../../core/bridge/settings.md) sets the limits:

| Field | Default | What it counts |
| --- | --- | --- |
| `retriesPerAction` | `3` | Failed actions in a row, and replies with no tool call. An action that goes through resets the count. A fourth failure in a row ends the turn with force at the default |
| `actionsPerTurn` | `250` | Calls to the action tools, the tools with a `reason` field, whether they fail or go through. Tools that read the state, look up rules, or change memory don't count |
| `turnMinutes` | `15` | Time from the first model call of the turn. The limit aborts the model call in progress |

`src/agents/turn-clock.ts` times `turnMinutes` for each turn. Its signal aborts the turn at the limit, and the runners read the time left from it. It stands still while the run is [paused](stopping.md#pause).

The token and cost limits for each turn end the turn the same way. They are in [stopping.md](stopping.md), with the session limits that stop the run.

A blocked `end_turn` counts as a failed action, and one that goes through ends the turn even at the actions limit. A [game load](../game-load.md) still cancels the turn, and sends no end turn.

## Passing failures

A model call can fail on something that passes on its own, such as an overloaded server, a rate limit, or a dropped connection. The [model client](../../core/bridge/model-client.md#failures) marks these `passing`, mid-stream too.

The model client runner calls the model again after a wait: 30 seconds, then 1 minute, 2 minutes, and on, doubling each time. Each wait logs `model_retry` as a warning, with the failure and the wait. The [status](../../core/bridge-window/control/session.md#model-link) names the agent and the wait until the call answers.

A load or a stop ends the wait and cancels the turn.

Once the next wait would be longer than the time the turn clock has left, the turn stops with the failure instead, and the [run stops](stopping.md). A turn that ended with force would skip its play, where the next start plays it once the provider is back.

The Agent SDK runner keeps its own retries, which the bridge doesn't see, so its waits never show in the status.

## Decisions

| Decision | Reason |
| --- | --- |
| Retry, action, and time limits per turn | One stuck turn cannot stop a game |
| A turn limit ends the turn with `force`, and a failed model call stops it | A stuck model at a limit would otherwise hold the game for every player. A model that can't be called would only force turn after turn with no play, as [run-modes/subscription-token.md](../../core/run-modes/subscription-token.md#decisions) says of a usage limit |
| A passing model failure waits and calls again, doubling the wait from 30 seconds | An outage often lasts minutes, and a stopped turn needs a new start. A wait that doubles asks the provider little while it is down |
| One turn clock times the limit, for the loop and the runners | The abort at the limit and the retry wait read the same time left, so the time a turn may take is counted in one place |
| A passing failure stops the turn before its wait would pass the time limit | The turn would end with force at the limit and skip its play. A stopped turn plays again on the next start |
| A forced end logs the blockers it skipped on one line, and the units on another | A forced turn can skip research or production, and the log shows which, so a review finds what the model couldn't resolve. A line per unit would bury the turn's other lines in a large empire |
| A reply with no tool call gets a nudge, and counts as a failure | A model that only writes may still act when asked, and one that only talks stops after a few replies |
| Only the action tools count against the actions limit | A turn reads the state and the rules many times between actions |
| Failures in a row count, and a success resets them | A model that tries a new input after each failure is still stuck |
| The time limit aborts the model call in progress | A long reasoning call would otherwise run a whole call past the limit |
| `actionsPerTurn` defaults to `250` | A late-game turn moves many units and runs many cities. A limit that scales with the empire waits for a measured late-game turn |
