// Runs: docs/design/core/bridge-window/control/runs.md

import { runPause } from "../agents/pause.js";
import { type Spend, describeSpend } from "../agents/spend.js";
import { type TurnSignal, turnSignal } from "../agents/turn-signal.js";
import type { ModelWait } from "../agents/loop.js";
import { resync } from "../connect.js";
import type { Config, ConnectionKind, ModelSetting, Provider } from "../config.js";
import type { CoreEvent } from "../events.js";
import type { Knowledge } from "../knowledge.js";
import type { Logger } from "../log.js";
import type { LogLevel } from "../log-levels.js";
import type { MemorySource } from "../mcp/context.js";
import type { TunerClient } from "../tuner/client.js";
import type { Action, ActionName, Actions } from "./actions.js";
import type { LimitsStatus, SessionLimits } from "./limits.js";
import type { McpServer, McpServerState } from "./mcp-server.js";
import type { AppliedSetup, SetupState } from "./setup.js";
import type { SessionStore } from "./session-store.js";

export type RunPhase = "idle" | "running" | "paused" | "stopping";

export type BridgeSession = "launching" | "ready" | "quitting";

export type GameLink = "connected" | "disconnected";

export type Connection = ConnectionKind | "none";

export type SignInState =
	| { state: "none" }
	| { state: "waiting" }
	| { state: "failed"; provider: Provider; error: string };

export interface RunStatus {
	session: BridgeSession;
	game: GameLink;
	modelWait: ModelWait | undefined;
	connection: Connection;
	mcpServer: McpServerState;
	phase: RunPhase;
	setup: SetupState;
	signIn: SignInState;
	actions: Actions;
	model: (Pick<ModelSetting, "provider" | "id" | "effort"> & { priced: boolean }) | undefined;
	mode: AppliedSetup["mode"] | undefined;
	turn: number | undefined;
	limits: LimitsStatus;
	logLevel: LogLevel;
}

export interface RunContext {
	store: SessionStore;
	limits: SessionLimits;
	server: Pick<McpServer, "close">;
	client: TunerClient;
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
		await agents?.stop();
		agents = undefined;
		// The stop ended the turns' waits, so the next run starts unpaused.
		runHold.resume();
		logger.warn("stopped", `Stopped the run: ${reason}. The run spent ${describeSpend(runSpend())}`, { reason, ...runSpend() });

		if (afterStop === "exit") {
			await exit();
		}

		store.set({ phase: "idle" });
	};

	const actionNow = (name: ActionName): Action => store.status().actions[name];

	// A turn count reached during a stop gets the stop in progress.
	let stopping = Promise.resolve();

	const endRun = (reason: string): Promise<void> => {
		const { phase } = store.get();

		if (phase === "running" || phase === "paused") {
			stopping = stopRun(reason);
		}

		return stopping;
	};

	const stop = (reason: string): Promise<void> => actionNow("stop").acts ? endRun(reason) : stopping;

	const pause = (): void => {
		if (actionNow("pause").acts) {
			runHold.pause();
			logger.info("paused", "Paused the run. It holds at its next step until it resumes");
			store.set({ phase: "paused" });
		}
	};

	const resume = (): void => {
		if (actionNow("resume").acts) {
			runHold.resume();
			logger.info("resumed", "Resumed the run");
			store.set({ phase: "running" });
		}
	};

	let quitting: Promise<void> | undefined;

	const quit = (reason: string): Promise<void> => {
		if (!actionNow("quit").acts) {
			return quitting ?? stopping;
		}

		afterStop = "exit";
		store.set({ session: "quitting" });
		quitting = endRun(reason).then(exit);

		return quitting;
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

		const onModelWait = (modelWait: ModelWait | undefined): void => store.set({ modelWait });

		spendAtStart = { ...limits.spend };
		const reports = { onTurnEnded, onStopRun, onGameOver, onSpend: store.refresh, onModelWait };

		agents = turnSignal({ client, logger, runner, model, journalEntries: config.journalEntries, limits: limits.limits, sessionSpend: limits.spend, now: context.now, pause: runHold, knowledge: context.knowledge, memory: context.memory, ...reports });
		store.set({ phase: "running" });

		if (client.isConnected) {
			await resync(client, logger, onEvent);
		}
	};

	// The start action acts only with a setup applied.
	const start = async (): Promise<void> => {
		if (actionNow("start").acts) {
			await playTurns(store.get().applied as AppliedSetup);
		}
	};

	return { start, stop, pause, resume, quit, onEvent };
}
