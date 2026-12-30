# Answer turns

How an agent answers a leader screen that another player opens outside the agent's turn, such as a request for a delegation during the AI turns, or one that [waited for its switch](turn-ends.md#waiting-requests). Part of the [turn loop](README.md).

The AI turns wait until a leader screen with a choice, or a deal, is answered, as [findings/actions/diplomacy/sessions.md](../../../findings/actions/diplomacy/sessions.md#comments) shows. The agent's turn can't start until they finish, so the bridge wakes the agent to answer.

At an agent's switch, its requests open one after another, so it can play several answer turns in a row. An answer turn also takes the next request when that opens before it returns.

## The signal

The core mod prints `AGENT_SESSION <playerID>` when a screen waits for the agent in the seat and it has no turn left to play. The resync prints it too, as [lines/turns.md](../../core/mod/lines/turns.md#session-signal) says. A goodbye closes on its own, so it prints nothing.

`turnSignal` in `src/agents/turn-signal.ts` starts an answer turn on the line. It shares the one turn at a time of each agent with the normal turns, so a session signal while a turn runs [waits for it](turn-signal.md#signals-that-wait) and logs `session_waiting`.

- **A session signal during a turn.** A screen can open at the agent's [switch](turn-ends.md), as soon as its end turn is held and before the bridge has finished that turn.
- **A turn signal during an answer turn.** The AI turns go on as soon as the last screen is answered, so the agent's next `AGENT_TURN` can come before the answer turn returns.

## One answer turn

`answerSessions(agent, context, { signal })` in `src/agents/loop.ts` plays it:

1. It reads the state. With nothing in `sessions` or `proposals`, it logs `answer_skipped` and calls no model. A state it can't read stops the turn.
2. It reads the agent's memory as a turn does, with `startMemory` when it is the agent's first call since the bridge started or a game loaded.
3. It hands the runner the turn message with `answer` set. The message says it isn't the agent's turn, names `respond_to_session` and `respond_to_deal`, and says there is no `end_turn`. It leaves out the blockers and last turn's decisions.
4. After each answer that goes through, `afterCall` reads the state again. Once nothing waits, the turn ends. A screen still waiting, such as the AI's next statement in the same session, keeps it going.
5. It logs `sessions_answered` with the game turn.

The core mod refuses every other action while a screen waits, as [actions/README.md](../../core/mod/actions/README.md#answer-a-leader-screen-first) says, so the runner needs no list of its own tools.

An answer turn writes no metrics, sets no ended turn, and logs no `turn_ended`, so the turn count and the evaluator see only real turns. Its model calls count against the session's spending limits.

## With no answer

The round waits on each open screen, so the bridge closes the ones that get no answer. `closeSessions` in `src/agents/unanswered.ts` calls the core mod's [`SentientSystems_CloseSessions`](../../core/mod/actions/deals.md#close-sessions), which accepts and refuses nothing. It logs `sessions_closed` with the players and the reason.

- **A [turn limit](failure-handling.md).** The answer turn ends, and the run goes on.
- **`--end-turn-only`.** It has no model to answer with, so it closes the screens at once, and the run goes on. Its runner says so with `canAnswer`.
- **A [defeated agent](turn-signal.md#a-defeated-agent).** Once its turn is cancelled, the bridge closes its screens, and the run goes on.
- **A run that stops.** Once its turns end, the bridge closes the screens of each player that had a session signal since the last load. This covers a [session spending limit](stopping.md) and a failed model call, which stop the run.

A game load, or an exit to the main menu, closes nothing, since the screens went with the game.

When the screens can't be closed, the bridge logs `sessions_not_closed`. At a limit, the answer turn then stops with `turn_stopped`, and the run stops.

## Decisions

| Decision | Reason |
| --- | --- |
| A screen outside the agent's turn starts its own short turn | The AI turns wait for the answer, and no turn signal comes until they finish |
| The answer turn ends once the state shows nothing waiting | It has no end turn to send. A screen can bring another statement in the same session, so one answer isn't always the end |
| The answer turn keeps every tool, and the core mod refuses the rest | One check in the core mod covers every action and every runner, including the Agent SDK's, which serves the tools itself |
| A limit closes the screens and lets the run go on | The agent already ended its turn, so a forced end turn would only fail. One stuck answer would otherwise hold the round for every player |
| A screen is closed, not refused | A refusal is an answer, and the agent gave none, as [deals-and-wars.md](../deals-and-wars.md#decisions) says |
| A run that stops closes the screens, though it sends no end turn | The next run plays an unfinished turn again. A screen outside a turn holds up the players that are still taking theirs, with no agent left to answer |
