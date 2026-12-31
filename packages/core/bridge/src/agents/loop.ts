// Turn loop: docs/design/agents/turn-loop/README.md

import type { Client } from "@modelcontextprotocol/client";
import { runAction } from "../actions/actions.js";
import { endTurn } from "../actions/turn.js";
import type { Limits, ModelSetting } from "../config.js";
import type { GameClient } from "../game/client.js";
import type { Logger } from "../log.js";
import { type LogEventFields, logEvent } from "../log-events.js";
import type { ToolContext } from "../mcp/context.js";
import type { TurnMemory } from "../memory/agent-memory.js";
import { type Memory, readMemory } from "../memory/store.js";
import { writeMetrics } from "../metrics/metrics-file.js";
import type { ToolDefinition } from "../model/client.js";
import { sectionSizes } from "../state/sizes.js";
import { type State, modelState, readState } from "../state/state.js";
import type { RunPause } from "./pause.js";
import { turnMessage } from "./prompt.js";
import type { AgentRunner, Answered, LoopLimit, TurnEnd } from "./runners/shared.js";
import type { Spend } from "./spend.js";
import { TIME_LIMIT, startTurnClock } from "./turn-clock.js";
import { closeSessions } from "./unanswered.js";

// A game turn, and how often it had started again: 0 for its first start.
export interface TurnStart {
	turn: number;
	again: number;
}

export interface Agent {
	playerID: number;
	system: string;
	tools: Client;
	definitions: ToolDefinition[];
	toolContext: ToolContext;
	// The same one that the tools write through.
	memory: TurnMemory;
	endedTurn?: TurnStart;
}

// One agent's; an ISO time, since the status goes to the window as JSON.
export interface ModelWait {
	player: number;
	playerName: string | undefined;
	reason: string;
	nextCall: string;
}

export interface LoopContext {
	client: GameClient;
	logger: Logger;
	runner: AgentRunner;
	model: ModelSetting;
	journalEntries: number;
	// Read at each check, so a limit set mid-run applies at the next call.
	limits: () => Limits;
	sessionSpend: Spend;
	onSpend?: () => void;
	onModelWait?: (player: number, wait: ModelWait | undefined) => void;
	now: () => Date;
	pause: RunPause;
	// One set for each load, so the agents write each turn's metrics once.
	metricsTurns: Set<number>;
	gameWaitMs?: number;
	retryWaitMs?: number;
}

export type TurnResult =
	| { ended: true }
	| { ended: false; reason: string; stopRun?: true }
	| { ended: false; skipped: true }
	| { ended: false; unanswered: true }
	| { ended: false; cancelled: true };

export interface TurnOptions {
	again?: number;
	signal?: AbortSignal;
}

// A signal aborted with no reason is a game load.
const CANCEL_TEXT = {
	load: "a game loaded",
	exit: "the player exited to the main menu",
	stop: "the bridge is stopping",
	defeat: "the agent was defeated",
};

export type CancelReason = keyof typeof CANCEL_TEXT;

const LIMIT_TEXT: Record<LoopLimit, (limits: Limits) => string> = {
	retriesPerAction: ({ retriesPerAction }) => `It reached the retries per action limit of ${retriesPerAction}, with ${retriesPerAction + 1} failures in a row`,
	actionsPerTurn: ({ actionsPerTurn }) => `It reached the actions per turn limit of ${actionsPerTurn}`,
	turnMinutes: ({ turnMinutes }) => `It reached the time per turn limit of ${turnMinutes} minutes`,
	tokensPerTurn: ({ tokensPerTurn }) => `It reached the tokens per turn limit of ${tokensPerTurn}`,
	costPerTurn: ({ costPerTurn }) => `It reached the cost per turn limit of $${costPerTurn}`,
	tokensPerSession: ({ tokensPerSession }) => `The session reached its token limit of ${tokensPerSession}`,
	costPerSession: ({ costPerSession }) => `The session reached its cost limit of $${costPerSession}`,
};

export async function playTurn(agent: Agent, context: LoopContext, { again = 0, signal }: TurnOptions = {}): Promise<TurnResult> {
	const { client, logger, now } = context;
	const isAgain = again > 0;
	const state = await readState(client, agent.playerID);

	if (isAborted(signal)) {
		return cancelTurn(logger, agent, signal);
	}

	if (!state.ok) {
		return stopTurn(logger, agent, `The state couldn't be read: ${state.error}`);
	}

	const turn = state.value.turn;

	// A second end turn would go out for a start already ended.
	if (agent.endedTurn?.turn === turn && agent.endedTurn.again >= again) {
		logger.info("turn_skipped", `Player ${agent.playerID} already ended turn ${turn}`, { player: agent.playerID, turn });

		return { ended: false, skipped: true };
	}

	// At the start, so the score and its categories agree.
	if (!isAgain && !context.metricsTurns.has(turn)) {
		// Before the write, since another agent can start during it.
		context.metricsTurns.add(turn);
		await writeMetrics(client, logger, { turn, point: "start", time: now() });
	}

	const memory = await readAgentMemory(agent, context);

	// The wait for a restore can take seconds.
	if (isAborted(signal)) {
		return cancelTurn(logger, agent, signal);
	}

	const message = turnMessage({ state: state.value, memory, journalEntries: context.journalEntries, again: isAgain });

	logStateSize(logger, agent.playerID, state.value, message, isAgain ? { again: true } : {});

	const atLimit = (limit: LoopLimit): Promise<TurnResult> => reachLimit(agent, context, limit);
	const result = await runInTime(agent, context, message, { cancel: signal, atLimit });

	if (result.ended) {
		agent.endedTurn = { turn, again };
		logEvent(logger, "turn_ended", `Player ${agent.playerID} ended turn ${turn}`, { player: agent.playerID, turn });
	}

	return result;
}

// A call, since the types take a signal checked once as settled.
function isAborted(signal: AbortSignal | undefined): boolean {
	return signal?.aborted === true;
}

async function readAgentMemory(agent: Agent, { logger, now }: LoopContext): Promise<Memory> {
	const { memory, warnings } = await agent.memory.start(agent.playerID, (folder) => readMemory(folder, now()));

	warnings.forEach((warning) => logger.warn("memory_warning", warning, { player: agent.playerID }));

	return memory;
}

type TurnKind = Pick<LogEventFields<"state_size">, "again" | "answer">;

function logStateSize(logger: Logger, player: number, state: State, message: string, kind: TurnKind): void {
	const read = modelState(state);
	const stateBytes = Buffer.byteLength(JSON.stringify(read));
	const sections = sectionSizes(read, stateBytes).map(({ name, bytes }) => ({ name, bytes }));
	const messageBytes = Buffer.byteLength(message);
	const { turn } = state;

	logEvent(logger, "state_size", `Player ${player}'s state on turn ${turn} is ${stateBytes} bytes, in a turn message of ${messageBytes} bytes`, { player, turn, stateBytes, messageBytes, sections, ...kind });
}

// The sessions section lists queued screens and unknown ones too.
function isWaiting(state: State): boolean {
	return state.sessions.length > 0 || state.proposals.length > 0;
}

// Answer turns: docs/design/agents/turn-loop/answer-turns.md
export async function answerSessions(agent: Agent, context: LoopContext, { signal }: TurnOptions = {}): Promise<TurnResult> {
	const { client, logger } = context;
	const player = agent.playerID;
	const state = await readState(client, player);

	if (isAborted(signal)) {
		return cancelTurn(logger, agent, signal);
	}

	if (!state.ok) {
		return stopTurn(logger, agent, `The state couldn't be read: ${state.error}`);
	}

	if (!isWaiting(state.value)) {
		logger.info("answer_skipped", `No leader screen waits on player ${player}`, { player });

		return { ended: false, skipped: true };
	}

	if (context.runner.canAnswer === false) {
		return leaveUnanswered(agent, context, "The run has no model to answer with");
	}

	const memory = await readAgentMemory(agent, context);

	// The wait for a restore can take seconds.
	if (isAborted(signal)) {
		return cancelTurn(logger, agent, signal);
	}

	// A failed read keeps the turn going, so the agent can answer again.
	const answered = async (): Promise<boolean> => {
		const after = await readState(client, player);

		return after.ok && !isWaiting(after.value);
	};

	const message = turnMessage({ state: state.value, memory, journalEntries: context.journalEntries, again: false, answer: true });

	logStateSize(logger, player, state.value, message, { answer: true });

	const atLimit = (limit: LoopLimit): Promise<TurnResult> => leaveUnanswered(agent, context, LIMIT_TEXT[limit](context.limits()), limit);
	const result = await runInTime(agent, context, message, { cancel: signal, atLimit, answered });

	if (result.ended) {
		logger.info("sessions_answered", `Player ${player} answered every leader screen waiting on turn ${state.value.turn}`, { player, turn: state.value.turn });
	}

	return result;
}

// The round waits on the screens, so the run goes on without an answer.
async function leaveUnanswered(agent: Agent, context: LoopContext, reason: string, limit?: LoopLimit): Promise<TurnResult> {
	const result = await closeSessions(context.client, context.logger, agent.playerID, reason);

	if (!result.ok) {
		return stopTurn(context.logger, agent, `${reason}, and its leader screens couldn't be closed: ${result.reason}`, { limit });
	}

	return { ended: false, unanswered: true };
}

interface RunOptions {
	cancel: AbortSignal | undefined;
	atLimit: (limit: LoopLimit) => Promise<TurnResult>;
	answered?: Answered;
}

// A combined signal takes the reason of the first one to abort.
async function runInTime(agent: Agent, context: LoopContext, message: string, { cancel, atLimit, answered }: RunOptions): Promise<TurnResult> {
	const clock = startTurnClock(context.limits().turnMinutes * 60_000, context.now, context.pause);
	const signal = cancel === undefined ? clock.signal : AbortSignal.any([cancel, clock.signal]);

	try {
		const end = await context.runner.runTurn({ agent, message, context, answered, clock }, signal);

		return await finishTurn(agent, context, end, signal, atLimit);
	} finally {
		clock.stop();
	}
}

async function finishTurn(agent: Agent, context: LoopContext, end: TurnEnd, signal: AbortSignal, atLimit: RunOptions["atLimit"]): Promise<TurnResult> {
	const { logger } = context;

	if ("ended" in end) {
		return end;
	}

	if ("sessionLimit" in end) {
		return stopRun(logger, agent, LIMIT_TEXT[end.sessionLimit](context.limits()), { limit: end.sessionLimit });
	}

	if ("failed" in end && end.stopRun) {
		return stopRun(logger, agent, end.failed);
	}

	// Before the failures and limits, which a cancel can cause.
	if (signal.aborted && signal.reason !== TIME_LIMIT) {
		return cancelTurn(logger, agent, signal);
	}

	if ("failed" in end) {
		return stopTurn(logger, agent, end.failed);
	}

	return await atLimit("limit" in end ? end.limit : TIME_LIMIT);
}

async function reachLimit(agent: Agent, context: LoopContext, limit: LoopLimit): Promise<TurnResult> {
	const { client, logger } = context;
	const player = agent.playerID;
	const reason = LIMIT_TEXT[limit](context.limits());
	const result = await runAction(client, endTurn, player, { force: true });

	if (!result.ok) {
		return stopTurn(logger, agent, `${reason}, and the forced end turn failed: ${result.reason}`, { limit });
	}

	logEvent(logger, "turn_forced", `Player ${player}'s turn was ended with force: ${reason}`, { player, reason, limit });

	const blockers = result.skipped?.list ?? [];
	const units = result.skipped?.units ?? [];

	if (blockers.length > 0) {
		logger.warn("blockers_skipped", `Player ${player}'s forced end turn skipped the blockers ${blockers.map(({ type }) => type).join(", ")}`, { player, blockers });
	}

	if (units.length > 0) {
		logger.warn("units_skipped", `Player ${player}'s forced end turn skipped the units that needed orders: ${units.join(", ")}`, { player, units });
	}

	return { ended: true };
}

type StopFields = Omit<LogEventFields<"turn_stopped">, "player" | "reason">;

function isCancelReason(reason: unknown): reason is CancelReason {
	return typeof reason === "string" && Object.hasOwn(CANCEL_TEXT, reason);
}

function cancelTurn(logger: Logger, agent: Agent, signal: AbortSignal | undefined): TurnResult {
	const why = isCancelReason(signal?.reason) ? CANCEL_TEXT[signal.reason] : CANCEL_TEXT.load;

	logger.info("turn_cancelled", `Player ${agent.playerID}'s turn was cancelled, because ${why}`, { player: agent.playerID });

	return { ended: false, cancelled: true };
}

function stopTurn(logger: Logger, agent: Agent, reason: string, fields: StopFields = {}): TurnResult {
	logEvent(logger, "turn_stopped", `Player ${agent.playerID}'s turn stopped without an end turn: ${reason}`, { player: agent.playerID, reason, ...fields });

	return { ended: false, reason };
}

function stopRun(logger: Logger, agent: Agent, reason: string, fields: StopFields = {}): TurnResult {
	stopTurn(logger, agent, reason, { ...fields, stopRun: true });

	return { ended: false, reason, stopRun: true };
}
