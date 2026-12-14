// Plays one agent turn: writes the metrics, reads the state and memory, has the
// runner play the turn, and ends it with force at a limit.
// docs/design/agents/turn-loop/README.md has the design.

import type { Client } from "@modelcontextprotocol/client";
import { endTurn } from "../actions/turn.js";
import type { Limits, ModelSetting } from "../config.js";
import type { Logger } from "../log.js";
import { type LogEventFields, logEvent } from "../log-events.js";
import type { ToolContext } from "../mcp/context.js";
import { readMemory, startMemory } from "../memory/store.js";
import { writeMetrics } from "../metrics/metrics-file.js";
import type { ToolDefinition } from "../model/client.js";
import { sectionSizes } from "../state/sizes.js";
import { type State, modelState, readState } from "../state/state.js";
import type { TunerClient } from "../tuner/client.js";
import type { RunPause } from "./pause.js";
import { turnMessage } from "./prompt.js";
import type { AgentRunner, Answered, LoopLimit, TurnEnd } from "./runners/shared.js";
import type { Spend } from "./spend.js";
import { TIME_LIMIT, startTurnClock } from "./turn-clock.js";

// What stays the same for an agent from turn to turn. first is true until
// its first turn after the bridge starts.
export interface Agent {
	playerID: number;
	system: string;
	tools: Client;
	definitions: ToolDefinition[];
	memoryFolder: string;
	// What the tools act with, for a runner that serves them over HTTP.
	toolContext: ToolContext;
	first: boolean;
	// The game turn of its last end turn that went through.
	endedTurn?: number;
	// The game turns it wrote start metrics lines for since the bridge started.
	metricsTurns: Set<number>;
}

// A model call that failed and waits to be made again: the provider's reason,
// and when the next call goes out, as an ISO time, since the status goes to
// the window as JSON.
export interface ModelWait {
	reason: string;
	nextCall: string;
}

export interface LoopContext {
	client: TunerClient;
	logger: Logger;
	runner: AgentRunner;
	model: ModelSetting;
	journalEntries: number;
	// Read at each check, so a limit set during a run applies from the next
	// model call. A session limit is the session's spend it stops at.
	limits: () => Limits;
	// What every agent's model calls spent since the bridge started.
	sessionSpend: Spend;
	// Called after each model call adds to sessionSpend.
	onSpend?: () => void;
	// Called with the model call that waits to be made again, and with
	// undefined once none waits.
	onModelWait?: (wait: ModelWait | undefined) => void;
	now: () => Date;
	// The run's pause, which the turn clock stands still for.
	pause: RunPause;
	// How long a turn waits between checks on a game that doesn't answer.
	gameWaitMs?: number;
	// The first wait before a model call is made again after a failure that
	// may pass, such as an overloaded server.
	retryWaitMs?: number;
}

// A turn that stops without an end turn leaves the game waiting on the agent,
// and stopRun asks the bridge to stop too. A skipped turn was already ended, so
// the game has moved on. A cancelled turn belongs to a game that is no longer
// loaded, or to a bridge that is stopping.
export type TurnResult =
	| { ended: true }
	| { ended: false; reason: string; stopRun?: true }
	| { ended: false; skipped: true }
	| { ended: false; cancelled: true };

// again is true when the game started the turn again after cancelling its
// end. signal cancels the turn, and its abort reason says why.
export interface TurnOptions {
	again?: boolean;
	signal?: AbortSignal;
}

// Why a turn is cancelled, by the reason its signal is aborted with. A signal
// aborted with no reason is a game load.
const CANCEL_TEXT = {
	load: "a game loaded",
	exit: "the player exited to the main menu",
	stop: "the bridge is stopping",
};

export type CancelReason = keyof typeof CANCEL_TEXT;

// How each limit reads in the log when the turn reaches it.
const LIMIT_TEXT: Record<LoopLimit, (limits: Limits) => string> = {
	retriesPerAction: ({ retriesPerAction }) => `It reached the retries per action limit of ${retriesPerAction}, with ${retriesPerAction + 1} failures in a row`,
	actionsPerTurn: ({ actionsPerTurn }) => `It reached the actions per turn limit of ${actionsPerTurn}`,
	turnMinutes: ({ turnMinutes }) => `It reached the time per turn limit of ${turnMinutes} minutes`,
	tokensPerTurn: ({ tokensPerTurn }) => `It reached the tokens per turn limit of ${tokensPerTurn}`,
	costPerTurn: ({ costPerTurn }) => `It reached the cost per turn limit of $${costPerTurn}`,
	tokensPerSession: ({ tokensPerSession }) => `The session reached its token limit of ${tokensPerSession}`,
	costPerSession: ({ costPerSession }) => `The session reached its cost limit of $${costPerSession}`,
};

// A turn started again keeps its turn number, so the agent plays it and is
// told so.
export async function playTurn(agent: Agent, context: LoopContext, { again = false, signal }: TurnOptions = {}): Promise<TurnResult> {
	const { client, logger, now } = context;
	const state = await readState(client, agent.playerID);

	if (signal?.aborted === true) {
		return cancelTurn(logger, agent, signal);
	}

	if (!state.ok) {
		return stopTurn(logger, agent, `The state couldn't be read: ${state.error}`);
	}

	const turn = state.value.turn;

	// A signal on a turn the agent already ended, such as from the resync,
	// would send a second end turn for it.
	if (!again && agent.endedTurn === turn) {
		logger.info("turn_skipped", `Player ${agent.playerID} already ended turn ${turn}`, { player: agent.playerID, turn });

		return { ended: false, skipped: true };
	}

	// At the start, so a game's lines begin at its first turn, and the score
	// and its categories agree, as the game has processed both. A turn started
	// again, or loaded onto again, keeps its first lines, as it may be partly
	// played. The turns after a load replay the game, so they write again.
	if (!again && !(agent.first && agent.metricsTurns.has(turn))) {
		await writeMetrics(client, logger, { turn, point: "start", time: now() });
		agent.metricsTurns.add(turn);
	}

	// The first turn moves memory from another game aside.
	const read = agent.first ? startMemory(agent.memoryFolder, turn, now()) : readMemory(agent.memoryFolder, now());

	agent.first = false;
	read.warnings.forEach((warning) => logger.warn("memory_warning", warning, { player: agent.playerID }));

	const message = turnMessage({ state: state.value, memory: read.memory, journalEntries: context.journalEntries, again });

	logStateSize(logger, agent.playerID, state.value, message, again ? { again } : {});

	const result = await runInTime(agent, context, message, signal);

	if (result.ended) {
		agent.endedTurn = turn;
		logEvent(logger, "turn_ended", `Player ${agent.playerID} ended turn ${turn}`, { player: agent.playerID, turn });
	}

	return result;
}

// The fields that say which kind of turn sent the message.
type TurnKind = Pick<LogEventFields<"state_size">, "again" | "answer">;

// Logs the size of the state as the model reads it and of the turn message,
// so the evaluator can fit the model's input tokens against the message's
// bytes.
function logStateSize(logger: Logger, player: number, state: State, message: string, kind: TurnKind): void {
	const read = modelState(state);
	const stateBytes = Buffer.byteLength(JSON.stringify(read));
	const sections = sectionSizes(read, stateBytes).map(({ name, bytes }) => ({ name, bytes }));
	const messageBytes = Buffer.byteLength(message);
	const { turn } = state;

	logEvent(logger, "state_size", `Player ${player}'s state on turn ${turn} is ${stateBytes} bytes, in a turn message of ${messageBytes} bytes`, { player, turn, stateBytes, messageBytes, sections, ...kind });
}

// Whether another player's leader screen or deal waits on the player. The
// sessions section lists queued screens and unknown ones too.
function isWaiting(state: State): boolean {
	return state.sessions.length > 0 || state.proposals.length > 0;
}

// Plays an answer turn: the agent answers the leader screens that wait on it
// outside its turn, while the AI turns wait. It ends once nothing waits, with
// no end turn, so it writes no metrics and counts as no ended turn. Nothing
// waiting, as when another answer turn got there first, plays nothing.
export async function answerSessions(agent: Agent, context: LoopContext, { signal }: TurnOptions = {}): Promise<TurnResult> {
	const { client, logger, now } = context;
	const player = agent.playerID;
	const state = await readState(client, player);

	if (signal?.aborted === true) {
		return cancelTurn(logger, agent, signal);
	}

	if (!state.ok) {
		return stopTurn(logger, agent, `The state couldn't be read: ${state.error}`);
	}

	if (!isWaiting(state.value)) {
		logger.info("answer_skipped", `No leader screen waits on player ${player}`, { player });

		return { ended: false, skipped: true };
	}

	// After a restart between turns, this is the agent's first call, so it
	// checks its memory as a first turn does.
	const read = agent.first ? startMemory(agent.memoryFolder, state.value.turn, now()) : readMemory(agent.memoryFolder, now());

	agent.first = false;
	read.warnings.forEach((warning) => logger.warn("memory_warning", warning, { player }));

	// A failed read keeps the turn going, so the agent can answer again.
	const answered = async (): Promise<boolean> => {
		const after = await readState(client, player);

		return after.ok && !isWaiting(after.value);
	};

	const message = turnMessage({ state: state.value, memory: read.memory, journalEntries: context.journalEntries, again: false, answer: true });

	logStateSize(logger, player, state.value, message, { answer: true });

	const result = await runInTime(agent, context, message, signal, answered);

	if (result.ended) {
		logger.info("sessions_answered", `Player ${player} answered every leader screen waiting on turn ${state.value.turn}`, { player, turn: state.value.turn });
	}

	return result;
}

// The turn's signal aborts at the time limit too, so it stops the call in
// progress. A combined signal takes the reason of the first one to abort.
async function runInTime(agent: Agent, context: LoopContext, message: string, cancel: AbortSignal | undefined, answered?: Answered): Promise<TurnResult> {
	const clock = startTurnClock(context.limits().turnMinutes * 60_000, context.now, context.pause);
	const signal = cancel === undefined ? clock.signal : AbortSignal.any([cancel, clock.signal]);

	try {
		const end = await context.runner.runTurn({ agent, message, context, answered, clock }, signal);

		return await finishTurn(agent, context, end, signal, answered !== undefined);
	} finally {
		clock.stop();
	}
}

// Turns how the runner's turn ended into the turn's result. A game load or a
// stop cancels the turn, and the time limit forces its end. An answer turn
// has no turn to end, so a limit stops it, and the game waits on the agent.
async function finishTurn(agent: Agent, context: LoopContext, end: TurnEnd, signal: AbortSignal, answer: boolean): Promise<TurnResult> {
	const { logger } = context;

	if ("ended" in end) {
		return end;
	}

	if ("sessionLimit" in end) {
		return stopRun(logger, agent, LIMIT_TEXT[end.sessionLimit](context.limits()), { limit: end.sessionLimit });
	}

	if ("failed" in end) {
		return end.stopRun ? stopRun(logger, agent, end.failed) : stopTurn(logger, agent, end.failed);
	}

	const limit = "limit" in end ? end.limit : signal.reason === TIME_LIMIT ? TIME_LIMIT : undefined;

	if (limit === undefined) {
		return cancelTurn(logger, agent, signal);
	}

	return answer ? stopTurn(logger, agent, LIMIT_TEXT[limit](context.limits()), { limit }) : await reachLimit(agent, context, limit);
}

// Ends the turn with force, so one stuck turn can't stop the game, and warns
// of the blockers and the units it skipped. A forced end that fails, such as
// with a deal waiting, stops the turn, and the game waits on the agent.
async function reachLimit(agent: Agent, context: LoopContext, limit: LoopLimit): Promise<TurnResult> {
	const { client, logger } = context;
	const player = agent.playerID;
	const reason = LIMIT_TEXT[limit](context.limits());
	const result = await endTurn(client, player, true);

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

// The fields a stopped turn adds to its turn_stopped record.
type StopFields = Omit<LogEventFields<"turn_stopped">, "player" | "reason">;

function cancelTurn(logger: Logger, agent: Agent, signal: AbortSignal): TurnResult {
	const reason: CancelReason = signal.reason === "stop" ? "stop" : signal.reason === "exit" ? "exit" : "load";

	logger.info("turn_cancelled", `Player ${agent.playerID}'s turn was cancelled, because ${CANCEL_TEXT[reason]}`, { player: agent.playerID });

	return { ended: false, cancelled: true };
}

function stopTurn(logger: Logger, agent: Agent, reason: string, fields: StopFields = {}): TurnResult {
	logEvent(logger, "turn_stopped", `Player ${agent.playerID}'s turn stopped without an end turn: ${reason}`, { player: agent.playerID, reason, ...fields });

	return { ended: false, reason };
}

// The bridge stops once the turn returns, as it does for the stop key.
function stopRun(logger: Logger, agent: Agent, reason: string, fields: StopFields = {}): TurnResult {
	stopTurn(logger, agent, reason, { ...fields, stopRun: true });

	return { ended: false, reason, stopRun: true };
}
