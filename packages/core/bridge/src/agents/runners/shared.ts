// What every runner shares: the shape of a runner, and the steps that play one
// tool call. docs/design/agents/turn-loop/README.md#runners has the design.

import type { Limits } from "../../config.js";
import type { ToolOutput } from "../../mcp/in-process.js";
import type { ToolDefinition, Usage } from "../../model/client.js";
import { waitForGame } from "../game-wait.js";
import type { Agent, LoopContext } from "../loop.js";
import { type Spend, type SpendLimit, addSpend, noSpend, reachedSpendLimit } from "../spend.js";
import type { TurnClock } from "../turn-clock.js";

// What a runner gets for one turn. limits are in context, and clock holds the
// time left in the turn. answered is set for an answer turn between turns,
// which has no end turn: it tells whether any leader screen still waits, and
// the turn ends once none does.
export interface RunnerTurn {
	agent: Agent;
	message: string;
	context: LoopContext;
	clock: TurnClock;
	answered?: Answered;
}

export type Answered = () => Promise<boolean>;

// The limits the agent loop checks. The control layer counts the turns per
// session, since a turn ends before the count can stop the run.
export type LoopLimit = Exclude<keyof Limits, "turnsPerSession">;

// How a runner's turn ended. The runner only reports it, and the turn loop
// ends the turn with force, logs, or cancels. aborted means the signal
// aborted, and its reason says why.
export type TurnEnd =
	| { ended: true }
	| { limit: LoopLimit }
	| { sessionLimit: SpendLimit }
	| { failed: string; stopRun: boolean }
	| { aborted: true };

// signal aborts at the time limit, a game load, or a stop, and the runner
// stops the call in progress.
export interface AgentRunner {
	runTurn: (turn: RunnerTurn, signal: AbortSignal) => Promise<TurnEnd>;
}

export const END_TURN = "end_turn";

// The tools that end the game turn when they go through. A congress vote ends
// the turn too, so the player can't vote again.
const TURN_ENDING_TOOLS = new Set([END_TURN, "vote_in_congress"]);

// The tools that answer a leader screen. An answer turn checks after each one
// that goes through whether any screen still waits.
const ANSWER_TOOLS = new Set(["respond_to_session", "respond_to_deal"]);

export const NUDGE = "You wrote no tool call. Take your next action, or call end_turn when you are done.";

// What a turn has spent against its limits. failures counts the failed
// actions in a row, and the replies with no tool call.
interface Tally {
	actions: number;
	failures: number;
	spend: Spend;
}

// What the calls of one turn share, in every runner.
export interface TurnRun {
	agent: Agent;
	context: LoopContext;
	signal: AbortSignal;
	clock: TurnClock;
	actions: Set<string>;
	tally: Tally;
	answered?: Answered;
}

export function startRun({ agent, context, clock, answered }: RunnerTurn, signal: AbortSignal): TurnRun {
	return { agent, context, signal, clock, actions: actionTools(agent.definitions), tally: { actions: 0, failures: 0, spend: noSpend() }, answered };
}

// The action tools are the ones with a reason, which every action takes.
function actionTools(definitions: ToolDefinition[]): Set<string> {
	return new Set(definitions.filter(({ inputSchema }) => inputSchema.properties?.reason !== undefined).map(({ name }) => name));
}

// Runs before each model call and each tool call. It waits while the run is
// paused, so no step starts in a pause. After an abort, a step would act in a
// new game or a stopped run, so it doesn't run. An abort waits for the call in
// progress, so no Lua command is cut off.
export async function beforeStep({ context, signal }: TurnRun): Promise<TurnEnd | undefined> {
	await context.pause.wait(signal);

	return signal.aborted ? { aborted: true } : undefined;
}

// Logs a call that ran, and returns the end it brings, if any. Once a
// turn-ending tool goes through, it's another player's turn, so no later call
// runs, and none runs past a limit.
export async function afterCall(run: TurnRun, name: string, input: unknown, output: ToolOutput): Promise<TurnEnd | undefined> {
	const { agent, context, signal, actions, tally } = run;
	const { client, logger } = context;

	// The failure is the text the model gets, which says why, such as a
	// game that didn't answer. The message keeps its first line.
	const outcome = output.isError ? `failed: ${output.text.split("\n")[0]}` : "done";

	logger.debug("tool_call", `${name}: ${outcome}`, { player: agent.playerID, tool: name, input, ok: !output.isError, ...(output.isError ? { failure: output.text } : {}) });

	if (TURN_ENDING_TOOLS.has(name) && !output.isError) {
		return { ended: true };
	}

	if (run.answered !== undefined && ANSWER_TOOLS.has(name) && !output.isError && await run.answered()) {
		return { ended: true };
	}

	const limit = actions.has(name) ? countAction(tally, output.isError, context.limits()) : undefined;

	if (limit !== undefined) {
		return { limit };
	}

	// A failed call may mean the game stopped answering, and the next call
	// or model call would only fail the same way. The wait ends only when the
	// game answers or the turn's signal aborts.
	if (output.isError && !await waitForGame(client, logger, agent.playerID, signal, context.gameWaitMs)) {
		return { aborted: true };
	}

	return undefined;
}

// Adds an action to the tally, and returns the limit it reaches, if any. A
// success resets the failures in a row.
function countAction(tally: Tally, failed: boolean, limits: Limits): LoopLimit | undefined {
	tally.actions += 1;
	tally.failures = failed ? tally.failures + 1 : 0;

	if (tally.failures > limits.retriesPerAction) {
		return "retriesPerAction";
	}

	return tally.actions >= limits.actionsPerTurn ? "actionsPerTurn" : undefined;
}

// Adds a model call to the turn's and the session's spend. At a spending
// limit, no more tool calls run. A session at its limit stops the run, which
// wins over a turn at its limit, since a forced end would start more turns.
export function spendCall({ context, tally }: TurnRun, usage: Usage): TurnEnd | undefined {
	addSpend(tally.spend, usage, context.model.price);
	addSpend(context.sessionSpend, usage, context.model.price);
	context.onSpend?.();

	const limits = context.limits();
	const sessionLimit = reachedSpendLimit(context.sessionSpend, limits, "session");

	if (sessionLimit !== undefined) {
		return { sessionLimit };
	}

	const limit = reachedSpendLimit(tally.spend, limits, "turn");

	return limit === undefined ? undefined : { limit };
}

// A reply with no tool call counts as a failure, like a failed action, and
// past the retries limit it ends the turn.
export function countNoToolCall({ context, tally }: TurnRun): TurnEnd | undefined {
	tally.failures += 1;

	return tally.failures > context.limits().retriesPerAction ? { limit: "retriesPerAction" } : undefined;
}
