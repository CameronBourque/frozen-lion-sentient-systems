// Runs: docs/design/core/bridge-window/control/runs.md

import { runPause } from "../agents/pause.js";
import { type Spend, describeSpend } from "../agents/spend.js";
import { type TurnSignal, turnSignal } from "../agents/turn-signal.js";
import type { ModelWait } from "../agents/loop.js";
import { clearSeatClaim, resyncForRun } from "../connect.js";
import type { Config } from "../config.js";
import type { CoreEvent } from "../events.js";
import type { GameClient } from "../game/client.js";
import type { Knowledge } from "../knowledge.js";
import type { Logger } from "../log.js";
import type { MemorySource } from "../memory/agent-memory.js";
import type { SessionLimits } from "./limits.js";
import type { McpServer } from "./mcp-server.js";
import type { AppliedSetup } from "./setup.js";
import type { SessionStore } from "./session-store.js";

export interface RunContext {
	store: SessionStore;
	limits: SessionLimits;
	server: Pick<McpServer, "close">;
	client: GameClient;
	logger: Logger;
	config: Config;
	knowledge: Knowledge;
	memory: MemorySource;
	now: () => Date;
	exit: () => Promise<void> | void;
	exitAfterStop: boolean;
}

export interface RunCalls {
	start: () => Promise<void>;
	stop: (reason: string) => Promise<void>;
	pause: () => void;
	resume: () => void;
	quit: (reason: string) => Promise<void>;
	onEvent: (event: CoreEvent) => void;
	isRunOn: () => boolean;
}

// The same list when nothing changes, so the store sends no status.
function withWait(waits: readonly ModelWait[], player: number, wait: ModelWait | undefined): readonly ModelWait[] {
	const others = waits.filter((other) => other.player !== player);

	if (wait === undefined) {
		return others.length === waits.length ? waits : others;
	}

	return [...others, wait].sort((a, b) => a.player - b.player);
}

export function runCalls(context: RunContext): RunCalls {
	const { store, limits, server, client, logger, config } = context;
	let agents: TurnSignal | undefined;
	// The session's spend when the run started, so the stop can name the run's.
	let spendAtStart: Spend = { tokens: 0, cost: 0 };
	const runHold = runPause();

	const runSpend = (): Spend => ({ tokens: limits.spend.tokens - spendAtStart.tokens, cost: limits.spend.cost - spendAtStart.cost });

	// A quit after a stop that exits the bridge exits it once.
	let exiting: Promise<void> | undefined;
	let afterStop: "idle" | "exit" = context.exitAfterStop ? "exit" : "idle";

	// Closes the MCP server first, so no request is cut off mid-reply.
	const exit = (): Promise<void> => {
		exiting ??= server.close().then(() => context.exit());

		return exiting;
	};

	const stopRun = async (reason: string): Promise<void> => {
		store.set(afterStop === "exit" ? { session: "quitting", phase: "stopping" } : { phase: "stopping" });
		logger.info("stopping", "Stopping once the Lua command in progress ends. Press Ctrl+C to exit at once.");
		// The claim ends as the turns do, so no request opens after them.
		await Promise.all([agents?.stop(), clearSeatClaim(client, logger)]);
		agents = undefined;
		// The stop ended the turns' waits, so the next run starts unpaused.
		runHold.resume();
		logger.warn("stopped", `Stopped the run: ${reason}. The run spent ${describeSpend(runSpend())}`, { reason, ...runSpend() });

		if (afterStop === "exit") {
			await exit();
		}

		store.set({ phase: "idle" });
	};

	// A turn count reached during a stop gets the stop in progress.
	let stopping = Promise.resolve();

	const endRun = (reason: string): Promise<void> => {
		const { phase } = store.get();

		if (phase === "running" || phase === "paused") {
			stopping = stopRun(reason);
		}

		return stopping;
	};

	const pause = (): void => {
		runHold.pause();
		logger.info("paused", "Paused the run. It holds at its next step until it resumes");
		store.set({ phase: "paused" });
	};

	const resume = (): void => {
		runHold.resume();
		logger.info("resumed", "Resumed the run");
		store.set({ phase: "running" });
	};

	const quit = (reason: string): Promise<void> => {
		afterStop = "exit";
		store.set({ session: "quitting" });

		return endRun(reason).then(exit);
	};

	const onTurnEnded = (): void => {
		const reached = limits.turnEnded();

		if (reached === undefined) {
			store.refresh();
		} else {
			void endRun(reached);
		}
	};

	const onEvent = (event: CoreEvent): void => {
		if (event.type === "turn" && event.turn !== undefined) {
			store.set({ turn: event.turn });
		}

		void agents?.onEvent(event);

		if (event.type === "game_exit" && context.exitAfterStop) {
			void endRun("The player exited to the main menu");
		}
	};

	const playTurns = async ({ runner, model }: AppliedSetup): Promise<void> => {
		const onStopRun = (): void => {
			void endRun("A turn stopped the run, as its warning says");
		};

		const onGameOver = (reason: string): void => {
			void endRun(reason);
		};

		const onModelWait = (player: number, wait: ModelWait | undefined): void => store.set({ modelWaits: withWait(store.get().modelWaits, player, wait) });

		spendAtStart = { ...limits.spend };
		const reports = { onTurnEnded, onStopRun, onGameOver, onSpend: store.refresh, onModelWait };

		agents = turnSignal({ client, logger, runner, model, journalEntries: config.journalEntries, limits: limits.limits, sessionSpend: limits.spend, now: context.now, pause: runHold, knowledge: context.knowledge, memory: context.memory, ...reports });
		store.set({ phase: "running" });

		if (client.isConnected) {
			await resyncForRun(client, logger, onEvent);
		}
	};

	// The start action acts only with a setup applied.
	const start = (): Promise<void> => playTurns(store.get().applied as AppliedSetup);

	const isRunOn = (): boolean => agents !== undefined;

	return { start, stop: endRun, pause, resume, quit, onEvent, isRunOn };
}
