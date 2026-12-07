// Starts an agent's turn on its turn signal. The core mod prints AGENT_TURN
// only for agent players, so each player it names gets an agent, built the
// first time. docs/design/agents/turn-loop/README.md has the design.

import { type CoreEvent, turnField, turnName } from "../events.js";
import type { Knowledge } from "../knowledge.js";
import type { MemorySource, ToolContext } from "../mcp/context.js";
import { connectClient, toolDefinitions } from "../mcp/in-process.js";
import { type GameEnding, writeFinalMetrics } from "../metrics/metrics-file.js";
import { createServer } from "../mcp/server.js";
import { writeReplay } from "../metrics/replay.js";
import { DEFAULT_PROFILE, systemPrompt } from "./prompt.js";
import { type Agent, type CancelReason, type LoopContext, type TurnResult, answerSessions, playTurn } from "./loop.js";

type TurnEvent = Extract<CoreEvent, { type: "turn" }>;

// onTurnEnded gets the count of agent turns ended since the run started,
// across all agents, each time one ends. onStopRun gets why a turn stopped
// without an end turn, or threw, which stops the bridge. onGameOver gets why
// the game is over for the agents: a team won, or every agent was defeated.
export interface SignalContext extends LoopContext {
	knowledge: Knowledge;
	memory: MemorySource;
	onTurnEnded?: (ended: number) => void;
	onStopRun?: (reason: string) => void;
	onGameOver?: (reason: string) => void;
}

// onEvent handles the core mod's events. stop cancels the running turns, writes
// the final metrics and the replay data, and settles once they end, and no turn
// starts after it.
export interface TurnSignal {
	onEvent: (event: CoreEvent) => Promise<void>;
	stop: () => Promise<void>;
}

// A turn in progress, and the controller that cancels it. answer is true for
// an answer turn. turn is the game turn its signal named, if any, for the logs.
interface RunningTurn {
	controller: AbortController;
	done: Promise<void>;
	answer: boolean;
	turn?: number;
}

// One turn runs at a time for each agent. A turn signal that comes while the
// player's turn is still running waits, and plays once that turn ends, since
// the game can start the next turn before the last one's end returns. A
// session signal then is skipped. A session signal starts an answer turn,
// which counts as no ended turn. A game load cancels the running turns. The
// promise onEvent returns settles when the turns it started end, and never
// rejects.
export function turnSignal(context: SignalContext): TurnSignal {
	const { logger } = context;
	const agents = new Map<number, Agent>();
	const running = new Map<number, RunningTurn>();
	// The last turn signal that came while the player's turn was running.
	const waiting = new Map<number, TurnEvent>();
	// The agents whose game loaded since their last turn.
	const loaded = new Set<number>();
	let stopped = false;
	let ended = 0;
	// Whether a turn started in the game that is loaded, so a bridge that
	// stops at the main menu writes no final metrics.
	let playedSinceLoad = false;
	// How the loaded game ended, for the final metrics.
	let ending: GameEnding | undefined;
	// The agents defeated in the loaded game.
	const defeated = new Set<number>();

	// A waiting signal belongs to the game or the run that is ending.
	const cancelAll = (reason: CancelReason): void => {
		waiting.clear();
		running.forEach(({ controller }) => controller.abort(reason));
	};

	// answer is true for an answer turn, and again for a turn started again.
	const play = async (playerId: number, mode: { answer: boolean; again: boolean }, signal: AbortSignal): Promise<void> => {
		try {
			// A turn that comes in a pause starts once the run resumes. A stop
			// ends the wait, and the turn then finds its signal aborted.
			await context.pause.wait(signal);

			const agent = agents.get(playerId) ?? await buildAgent(context, playerId);

			agents.set(playerId, agent);
			playedSinceLoad = true;

			// The loaded game may be an earlier save of the same turn, or
			// another game, so the agent starts over as it does on a restart.
			if (loaded.delete(playerId)) {
				agent.first = true;
				agent.endedTurn = undefined;
			}

			const result: TurnResult = mode.answer
				? await answerSessions(agent, context, { signal })
				: await playTurn(agent, context, { again: mode.again, signal });

			if (result.ended && !mode.answer) {
				ended += 1;
				context.onTurnEnded?.(ended);
			} else if ("reason" in result) {
				// The game waits on the agent, so no signal would come to play
				// the turn again. The run stops, and a restart resumes it.
				context.onStopRun?.(result.reason);
			}
		} catch (error) {
			// A turn that throws stops the run the same way.
			logger.warn("turn_failed", `Player ${playerId}'s turn failed: ${String(error)}`, { player: playerId, reason: String(error) });
			context.onStopRun?.(String(error));
		} finally {
			running.delete(playerId);
		}
	};

	const stop = async (): Promise<void> => {
		stopped = true;
		cancelAll("stop");
		await Promise.all([...running.values()].map(({ done }) => done));

		if (playedSinceLoad) {
			await writeFinalMetrics(context.client, logger, context.now(), ending);
			await writeReplay(context.client, logger);
		}
	};

	const onEvent = async (event: CoreEvent): Promise<void> => {
		if (event.type === "game_ready") {
			agents.forEach((_, playerId) => loaded.add(playerId));
			playedSinceLoad = false;
			ending = undefined;
			defeated.clear();
			cancelAll("load");

			return;
		}

		// The game pauses on its end screen, so no turn comes after it.
		if (event.type === "game_over") {
			ending = { victory: event.victory, winners: event.winners };
			context.onGameOver?.(`The game ended with ${event.victory}`);

			return;
		}

		// A defeated player gets no more turns. Once no agent is left, the
		// bridge would wait for a turn that never comes.
		if (event.type === "agent_defeated") {
			defeated.add(event.playerId);

			if ([...agents.keys()].every((playerId) => defeated.has(playerId))) {
				context.onGameOver?.("Every agent was defeated");
			}

			return;
		}

		// The game is gone, so a turn in progress can't go on, and a stop
		// has no game to read the final metrics from.
		if (event.type === "game_exit") {
			playedSinceLoad = false;
			cancelAll("exit");

			return;
		}

		if (event.type !== "turn" && event.type !== "session") {
			return;
		}

		const { playerId } = event;
		const current = running.get(playerId);

		// A cancelled turn may still wait on a call. The new turn waits for it,
		// so the two never share the agent. The AI turns go on once the last
		// screen is answered, so the agent's turn can start before its answer
		// turn returns, and waits for it too.
		if (current?.controller.signal.aborted === true || (current?.answer === true && event.type === "turn")) {
			await current.done;
		}

		// A stopping bridge exits once its turns end, so a new one would only
		// be cut off.
		if (stopped) {
			return;
		}

		const busy = running.get(playerId);

		if (busy !== undefined) {
			if (event.type === "turn") {
				waiting.set(playerId, event);
				logger.info("turn_waiting", `${turnName(event)} waits for the turn in progress to end`, { player: playerId, ...turnField(event.turn) });
			} else {
				logger.info("turn_skipped", `${turnName({ playerId, turn: busy.turn })} is already being played`, { player: playerId, ...turnField(busy.turn) });
			}

			return;
		}

		const controller = new AbortController();
		const mode = event.type === "session" ? { answer: true, again: false } : { answer: false, again: event.again };
		const done = play(playerId, mode, controller.signal);

		running.set(playerId, { controller, done, answer: mode.answer, turn: event.type === "turn" ? event.turn : undefined });
		await done;

		// A signal for a turn the agent just ended plays nothing, as the loop
		// skips a turn it already ended.
		const next = waiting.get(playerId);

		if (next !== undefined) {
			waiting.delete(playerId);
			await onEvent(next);
		}
	};

	return { onEvent, stop };
}

// Each agent gets its own MCP server, whose tools act for its player.
async function buildAgent(context: SignalContext, playerID: number): Promise<Agent> {
	const { client, logger, memory } = context;
	const system = systemPrompt(context.knowledge, DEFAULT_PROFILE);

	system.warnings.forEach((warning) => logger.warn("prompt_warning", warning, { player: playerID }));

	const toolContext: ToolContext = { client, player: () => Promise.resolve({ ok: true, playerID }), memory, logger };
	const tools = await connectClient(createServer(toolContext));

	return { playerID, system: system.text, tools, definitions: await toolDefinitions(tools), memoryFolder: memory(playerID), toolContext, first: true, metricsTurns: new Set() };
}
