// Turn signal: docs/design/agents/turn-loop/turn-signal.md

import { type CoreEvent, turnField, turnName } from "../events.js";
import { readGame } from "../game/game.js";
import type { Knowledge } from "../knowledge.js";
import type { ToolContext } from "../mcp/context.js";
import { connectClient, toolDefinitions } from "../mcp/in-process.js";
import type { SharedMemory } from "../memory/agent-memory.js";
import { type GameEnding, writeFinalMetrics } from "../metrics/metrics-file.js";
import { createServer } from "../mcp/server.js";
import { writeReplay } from "../metrics/replay.js";
import { DEFAULT_PROFILE, systemPrompt } from "./prompt.js";
import { type Agent, type CancelReason, type LoopContext, type TurnResult, answerSessions, playTurn } from "./loop.js";
import { closeSessions } from "./unanswered.js";

type Signal = Extract<CoreEvent, { type: "turn" | "session" }>;

export interface SignalContext extends Omit<LoopContext, "metricsTurns"> {
	knowledge: Knowledge;
	memory: SharedMemory;
	onTurnEnded?: (ended: number) => void;
	onStopRun?: (reason: string) => void;
	onGameOver?: (reason: string) => void;
}

export interface TurnSignal {
	onEvent: (event: CoreEvent) => Promise<void>;
	stop: () => Promise<void>;
}

interface SignalAgent extends Agent {
	// Its tools log the name that the last read gave.
	readName: () => Promise<void>;
}

interface RunningTurn {
	controller: AbortController;
	done: Promise<void>;
}

// The promise onEvent returns settles when its turns end, and never rejects.
export function turnSignal(context: SignalContext): TurnSignal {
	const { logger } = context;
	const agents = new Map<number, SignalAgent>();
	const running = new Map<number, RunningTurn>();
	// In the order they came, with one of each type at most.
	const waiting = new Map<number, Signal[]>();
	// The players a leader screen may still wait on, for a stop.
	const signalled = new Set<number>();
	const loaded = new Set<number>();
	const metricsTurns = new Set<number>();
	const loopContext: LoopContext = { ...context, metricsTurns };
	let stopped = false;
	let ended = 0;
	// A bridge that stops at the main menu writes no final metrics.
	let playedSinceLoad = false;
	let ending: GameEnding | undefined;

	// A waiting signal belongs to the game or the run that is ending.
	const cancelAll = (reason: CancelReason): void => {
		waiting.clear();
		running.forEach(({ controller }) => controller.abort(reason));
	};

	const wait = (signal: Signal): void => {
		const { playerId } = signal;
		const others = (waiting.get(playerId) ?? []).filter(({ type }) => type !== signal.type);

		waiting.set(playerId, [...others, signal]);

		if (signal.type === "turn") {
			logger.info("turn_waiting", `${turnName(signal)} waits for the turn in progress to end`, { player: playerId, ...turnField(signal.turn) });
		} else {
			logger.info("session_waiting", `Player ${playerId}'s leader screen waits for the turn in progress to end`, { player: playerId });
		}
	};

	const play = async (playerId: number, mode: { answer: boolean; again: number }, signal: AbortSignal): Promise<void> => {
		try {
			// A stop ends the wait, and the turn then finds its signal aborted.
			await context.pause.wait(signal);

			const agent = agents.get(playerId) ?? await buildAgent(context, playerId);

			agents.set(playerId, agent);
			playedSinceLoad = true;
			await agent.readName();

			// The loaded game may be an earlier save, so the agent starts over.
			if (loaded.delete(playerId)) {
				agent.endedTurn = undefined;
			}

			const result: TurnResult = mode.answer
				? await answerSessions(agent, loopContext, { signal })
				: await playTurn(agent, loopContext, { again: mode.again, signal });

			if (result.ended && !mode.answer) {
				ended += 1;
				context.onTurnEnded?.(ended);
			} else if ("reason" in result && (result.stopRun || !signal.aborted)) {
				// No signal would come to play it again, so the run stops.
				context.onStopRun?.(result.reason);
			}
		} catch (error) {
			// A turn that throws stops the run the same way, unless cancelled.
			logger.warn("turn_failed", `Player ${playerId}'s turn failed: ${String(error)}`, { player: playerId, reason: String(error) });

			if (!signal.aborted) {
				context.onStopRun?.(String(error));
			}
		} finally {
			running.delete(playerId);
		}
	};

	// Defeats: docs/design/agents/turn-loop/turn-signal.md#a-defeated-agent
	const endAgent = async (playerId: number): Promise<void> => {
		const turn = running.get(playerId);

		waiting.delete(playerId);
		// A stop before the turn ends closes its screens instead.
		signalled.add(playerId);
		turn?.controller.abort("defeat");
		await turn?.done;

		if (!stopped && signalled.delete(playerId)) {
			await closeSessions(context.client, logger, playerId, "The agent was defeated");
		}
	};

	const stop = async (): Promise<void> => {
		stopped = true;
		cancelAll("stop");
		await Promise.all([...running.values()].map(({ done }) => done));

		// The round would wait on them with no one to answer.
		for (const playerId of signalled) {
			await closeSessions(context.client, logger, playerId, "The run stopped");
		}

		if (playedSinceLoad) {
			await writeFinalMetrics(context.client, logger, context.now(), ending);
			await writeReplay(context.client, logger);
		}
	};

	const onEvent = async (event: CoreEvent): Promise<void> => {
		if (event.type === "game_ready") {
			agents.forEach((_, playerId) => loaded.add(playerId));
			// The save can come from mid-turn, so its turn keeps its lines.
			metricsTurns.forEach((turn) => {
				if (turn !== event.turn) {
					metricsTurns.delete(turn);
				}
			});
			playedSinceLoad = false;
			signalled.clear();
			ending = undefined;
			cancelAll("load");

			return;
		}

		// The game pauses on its end screen, so no turn comes after it.
		if (event.type === "game_over") {
			ending = { victory: event.victory, winners: event.winners };
			context.onGameOver?.(`The game ended with ${event.victory}`);

			return;
		}

		if (event.type === "agent_defeated") {
			await endAgent(event.playerId);

			return;
		}

		// With no agent left, no turn would ever come.
		if (event.type === "no_agents_left") {
			context.onGameOver?.("Every agent was defeated");

			return;
		}

		// No game is left to play a turn or read the final metrics from.
		if (event.type === "game_exit") {
			playedSinceLoad = false;
			signalled.clear();
			cancelAll("exit");

			return;
		}

		if (event.type !== "turn" && event.type !== "session") {
			return;
		}

		const { playerId } = event;
		const current = running.get(playerId);

		if (event.type === "session") {
			signalled.add(playerId);
		}

		// Waits for a cancelled turn, so two never share the agent.
		if (current?.controller.signal.aborted === true) {
			await current.done;
		}

		// A stopping bridge exits once its turns end, so a new one is cut off.
		if (stopped) {
			return;
		}

		if (running.has(playerId)) {
			wait(event);

			return;
		}

		const controller = new AbortController();
		const mode = event.type === "session" ? { answer: true, again: 0 } : { answer: false, again: event.again };
		const done = play(playerId, mode, controller.signal);

		running.set(playerId, { controller, done });
		await done;

		// One that the turn already ended or answered plays nothing.
		const next = waiting.get(playerId)?.shift();

		if (next !== undefined) {
			await onEvent(next);
		}
	};

	return { onEvent, stop };
}

// Each agent gets its own MCP server, whose tools act for its player.
async function buildAgent(context: SignalContext, playerID: number): Promise<SignalAgent> {
	const { client, logger } = context;
	const memory = context.memory.forTurns();
	const system = systemPrompt(context.knowledge, DEFAULT_PROFILE);

	system.warnings.forEach((warning) => logger.warn("prompt_warning", warning, { player: playerID }));

	let name: string | undefined;

	const readName = async (): Promise<void> => {
		const game = await readGame(client, playerID);

		if (game.ok) {
			({ name } = game.value);
		} else {
			logger.warn("name_unread", `Player ${playerID}'s name couldn't be read: ${game.error}`, { player: playerID, reason: game.error });
		}
	};

	const toolContext: ToolContext = { client, player: () => Promise.resolve({ ok: true, playerID, name }), memory, logger };
	const tools = await connectClient(createServer(toolContext));

	return { playerID, system: system.text, tools, definitions: await toolDefinitions(tools), toolContext, memory, readName };
}
