// Runners: docs/design/agents/turn-loop/README.md#runners

import { ACTION_SPECS } from "../../actions/specs.js";
import { endTurn } from "../../actions/turn.js";
import type { Limits } from "../../config.js";
import type { ToolOutput } from "../../mcp/in-process.js";
import type { ToolDefinition, Usage } from "../../model/client.js";
import { waitForGame } from "../game-wait.js";
import type { Agent, LoopContext } from "../loop.js";
import { type Spend, type SpendLimit, addSpend, noSpend, reachedSpendLimit } from "../spend.js";
import type { TurnClock } from "../turn-clock.js";

// answered tells an answer turn whether any leader screen still waits.
export interface RunnerTurn {
	agent: Agent;
	message: string;
	context: LoopContext;
	clock: TurnClock;
	answered?: Answered;
}

export type Answered = () => Promise<boolean>;

// A turn ends before the count can stop the run, so control counts them.
export type LoopLimit = Exclude<keyof Limits, "turnsPerSession">;

// The runner only reports it; the turn loop ends, logs, or cancels.
export type TurnEnd =
	| { ended: true }
	| { limit: LoopLimit }
	| { sessionLimit: SpendLimit }
	| { failed: string; stopRun: boolean }
	| { aborted: true };

export interface AgentRunner {
	// False with no model, so the loop asks it for no answers.
	canAnswer?: false;
	runTurn: (turn: RunnerTurn, signal: AbortSignal) => Promise<TurnEnd>;
}

export const END_TURN = endTurn.tool;

// A congress vote ends the turn too, so the player can't vote again.
const TURN_ENDING_TOOLS = new Set(ACTION_SPECS.filter(({ endsTurn }) => endsTurn).map(({ tool }) => tool));

const ANSWER_TOOLS = new Set(["respond_to_session", "respond_to_deal"]);

export const NUDGE = "You wrote no tool call. Take your next action, or call end_turn when you are done.";

// failures counts the failed actions in a row and replies with no call.
interface Tally {
	actions: number;
	failures: number;
	spend: Spend;
}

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

// An abort waits for the call in progress, so no Lua command is cut off.
export async function beforeStep({ context, signal }: TurnRun): Promise<TurnEnd | undefined> {
	await context.pause.wait(signal);

	return signal.aborted ? { aborted: true } : undefined;
}

// After a turn-ending tool it's another player's turn, so no call runs.
export async function afterCall(run: TurnRun, name: string, input: unknown, output: ToolOutput): Promise<TurnEnd | undefined> {
	const { agent, context, signal, actions, tally } = run;
	const { client, logger } = context;

	// The model's failure text says why; the log keeps its first line.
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

	// A failed call may mean the game stopped answering.
	if (output.isError && !await waitForGame(client, logger, agent.playerID, signal, context.gameWaitMs)) {
		return { aborted: true };
	}

	return undefined;
}

function countAction(tally: Tally, failed: boolean, limits: Limits): LoopLimit | undefined {
	tally.actions += 1;
	tally.failures = failed ? tally.failures + 1 : 0;

	if (tally.failures > limits.retriesPerAction) {
		return "retriesPerAction";
	}

	return tally.actions >= limits.actionsPerTurn ? "actionsPerTurn" : undefined;
}

// A session limit wins, since a forced end would start more turns.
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

export function countNoToolCall({ context, tally }: TurnRun): TurnEnd | undefined {
	tally.failures += 1;

	return tally.failures > context.limits().retriesPerAction ? { limit: "retriesPerAction" } : undefined;
}
