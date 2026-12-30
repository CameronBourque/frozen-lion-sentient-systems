# Answer turns

How an agent answers a leader screen that another player opens outside the agent's turn, such as a request for a delegation during the AI turns. Part of the [turn loop](README.md).

The AI turns wait until a leader screen with a choice, or a deal, is answered, as [findings/actions/diplomacy/sessions.md](../../../findings/actions/diplomacy/sessions.md#comments) shows. The agent's turn can't start until they finish, so the bridge wakes the agent to answer.

## The signal

The core mod prints `AGENT_SESSION <playerID>` when a screen waits for the agent in the seat and it has no turn left to play. The resync prints it too, as [lines.md](../../core/mod/lines.md#session-signal) says. A goodbye closes on its own, so it prints nothing.

`turnSignal` in `src/agents/turn-signal.ts` starts an answer turn on the line. It shares the one turn at a time of each agent with the normal turns, so a session signal while a turn runs logs `turn_skipped`.

The AI turns go on as soon as the last screen is answered, so the agent's next `AGENT_TURN` can come before the answer turn returns. That turn waits for the answer turn instead of being skipped.

## One answer turn

`answerSessions(agent, context, { signal })` in `src/agents/loop.ts` plays it:

1. It reads the state. With nothing in `sessions` or `proposals`, it logs `answer_skipped` and calls no model. A state it can't read stops the turn.
2. It reads the agent's memory as a turn does, with `startMemory` when it is the agent's first call since the bridge started or a game loaded.
3. It hands the runner the turn message with `answer` set. The message says it isn't the agent's turn, names `respond_to_session` and `respond_to_deal`, and says there is no `end_turn`. It leaves out the blockers and last turn's decisions.
4. After each answer that goes through, `afterCall` reads the state again. Once nothing waits, the turn ends. A screen still waiting, such as the AI's next statement in the same session, keeps it going.
5. It logs `sessions_answered` with the game turn.

The core mod refuses every other action while a screen waits, as [actions/README.md](../../core/mod/actions/README.md#answer-a-leader-screen-first) says, so the runner needs no list of its own tools.

An answer turn writes no metrics, sets no ended turn, and logs no `turn_ended`, so the turn count and the evaluator see only real turns. Its model calls count against the session's spending limits.

A [turn limit](failure-handling.md) stops an answer turn with `turn_stopped`, with no forced end turn, since the agent already ended its turn. The run then stops, as for any stopped turn.

`--end-turn-only` has no model to answer with, so its answer turn fails at its end turn, and the run stops.

## Decisions

| Decision | Reason |
| --- | --- |
| A screen outside the agent's turn starts its own short turn | The AI turns wait for the answer, and no turn signal comes until they finish |
| The answer turn ends once the state shows nothing waiting | It has no end turn to send. A screen can bring another statement in the same session, so one answer isn't always the end |
| The answer turn keeps every tool, and the core mod refuses the rest | One check in the core mod covers every action and every runner, including the Agent SDK's, which serves the tools itself |
| A limit stops an answer turn, with no forced end | The agent already ended its turn, so a forced end turn would only fail |
