// Runs and their status: docs/design/core/bridge-window/control/runs.md

import { endTurnOnlyRunner } from "../agents/runners/end-turn-only-runner.js";
import { runPause } from "../agents/pause.js";
import { type Spend, describeSpend } from "../agents/spend.js";
import { type TurnSignal, turnSignal } from "../agents/turn-signal.js";
import type { ModelWait } from "../agents/loop.js";
import { resync } from "../connect.js";
import type { ConnectionKind, ModelSetting, Provider } from "../config.js";
import type { CoreEvent } from "../events.js";
import type { Knowledge } from "../knowledge.js";
import { type StartResult, saveConnection, saveLimits } from "../load-config.js";
import type { Logger } from "../log.js";
import type { LogLevel } from "../log-levels.js";
import type { MemorySource } from "../mcp/context.js";
import { localPlayer } from "../mcp/player.js";
import type { FactsResult } from "../model/model-facts.js";
import { type ProviderDef } from "../model/providers/provider.js";
import type { TunerClient } from "../tuner/client.js";
import type { Action, ActionName, Actions, ControlResult } from "./actions.js";
import { type LimitChanges, type LimitName, type LimitsStatus, type SessionLimits, sessionLimits } from "./limits.js";
import { type McpServerState, type StartMcp, mcpServer } from "./mcp-server.js";
import { modelLists } from "./model-lists.js";
import { type AppliedSetup, type SetupCalls, type SetupState, setupCalls } from "./setup.js";
import { sessionStore } from "./session-store.js";
import { type SignInCalls, signInCalls } from "./sign-in.js";

export interface ControlContext {
	started: Pick<Extract<StartResult, { ok: true }>, "config" | "path" | "endTurnOnly">;
	client: TunerClient;
	logger: Logger;
	knowledge: Knowledge;
	memory: MemorySource;
	providers: ProviderDef[];
	facts: () => Promise<FactsResult>;
	exit: () => Promise<void> | void;
	exitAfterStop: boolean;
	now: () => Date;
	startMcp?: StartMcp;
	connection: Connection;
}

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

export interface Control extends SetupCalls, SignInCalls, Pick<SessionLimits, "useConfigValue"> {
	setLimits: (changes: LimitChanges, options: { save: boolean }) => ControlResult;
	ready: () => void;
	connect: (kind: ConnectionKind, options: { save: boolean }) => ControlResult;
	toMainMenu: () => ControlResult;
	start: () => Promise<void>;
	stop: (reason: string) => Promise<void>;
	pause: () => void;
	resume: () => void;
	quit: (reason: string) => Promise<void>;
	status: () => RunStatus;
	onStatus: (listener: (status: RunStatus) => void) => () => void;
	onEvent: (event: CoreEvent) => void;
}

function endTurnsOnly({ started, logger }: ControlContext): AppliedSetup {
	logger.info("end_turn_only", "Agents will end each turn with force and call no model, because of --end-turn-only");

	return { model: started.config.model, mode: "end-turn-only", runner: endTurnOnlyRunner() };
}

const CONNECTION_LINES: Record<Connection, string> = {
	none: "Back at the Main menu. No agent plays the turns",
	agent: "The built-in agent plays the turns",
	mcp: "An MCP client plays the turns",
};

export function createControl(context: ControlContext): Control {
	const { started, client, logger } = context;
	const { config } = started;
	let agents: TurnSignal | undefined;
	// The session's spend when the run started, so the stop can name the run's.
	let spendAtStart: Spend = { tokens: 0, cost: 0 };
	const limits = sessionLimits(config.limits);
	const runHold = runPause();
	const server = mcpServer(config.mcpPort, { client, player: localPlayer(client), memory: context.memory, logger }, () => store.refresh(), context.startMcp);
	const lists = modelLists({ config, providers: context.providers, facts: context.facts, logger, now: context.now });
	const store = sessionStore({
		session: "launching",
		game: client.isConnected ? "connected" : "disconnected",
		modelWait: undefined,
		connection: context.connection,
		phase: "idle",
		turn: undefined,
		signIn: { state: "none" },
		checking: false,
		applied: started.endTurnOnly ? endTurnsOnly(context) : undefined,
	}, { server, limits, logger });

	const runSpend = (): Spend => ({ tokens: limits.spend.tokens - spendAtStart.tokens, cost: limits.spend.cost - spendAtStart.cost });

	client.on("connected", () => store.set({ game: "connected" }));
	client.on("disconnected", () => store.set({ game: "disconnected" }));

	const setModelWait = (modelWait: ModelWait | undefined): void => store.set({ modelWait });

	const ready = (): void => {
		if (store.get().session === "launching") {
			store.set({ session: "ready" });
		}
	};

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

	const applyLimits = (change: () => ControlResult): ControlResult => {
		const action = actionNow("limits");
		const result = action.acts ? change() : { ok: false as const, errors: [action.reason] };

		if (result.ok) {
			store.refresh();
		}

		return result;
	};

	// A save that fails still applies the values, for this session only.
	const saveChanges = (changes: LimitChanges): void => {
		const error = saveLimits(started.path, changes);

		if (error === undefined) {
			limits.saved(changes);
		} else {
			logger.warn("limits_warning", error);
		}
	};

	const setLimits: Control["setLimits"] = (changes, { save }) => applyLimits(() => {
		const result = limits.setLimits(changes);

		if (result.ok && save) {
			saveChanges(changes);
		}

		return result;
	});

	const useConfigValue = (name: LimitName): void => {
		applyLimits(() => {
			limits.useConfigValue(name);

			return { ok: true };
		});
	};

	const playTurns = async ({ runner, model }: AppliedSetup): Promise<void> => {
		const onStopRun = (): void => {
			void endRun("A turn stopped the run, as its warning says");
		};

		const onGameOver = (reason: string): void => {
			void endRun(reason);
		};

		spendAtStart = { ...limits.spend };
		const reports = { onTurnEnded, onStopRun, onGameOver, onSpend: store.refresh, onModelWait: setModelWait };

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

	const saveChosen = (kind: ConnectionKind): void => {
		const error = saveConnection(started.path, kind);

		if (error === undefined) {
			config.connection = kind;
		} else {
			logger.warn("connection_warning", error);
		}
	};

	const choose = (action: ActionName, next: Connection, save?: () => void): ControlResult => {
		const now = actionNow(action);

		if (!now.acts) {
			return { ok: false, errors: [now.reason] };
		}

		const was = store.get().connection;

		if (was !== next) {
			logger.info("connection", CONNECTION_LINES[next], { connection: next });

			save?.();

			store.batch(() => {
				store.set({ connection: next });

				if (next === "mcp") {
					void server.start();
				} else if (was === "mcp") {
					void server.close();
				}
			});
		}

		return { ok: true };
	};

	const connect: Control["connect"] = (kind, { save }) => choose("connect", kind, save ? () => saveChosen(kind) : undefined);

	const toMainMenu = (): ControlResult => choose("main-menu", "none");

	const onEvent = (event: CoreEvent): void => {
		if (event.type === "turn" && event.turn !== undefined) {
			store.set({ turn: event.turn });
		}

		void agents?.onEvent(event);

		if (event.type === "game_exit" && context.exitAfterStop) {
			void endRun("The player exited to the main menu");
		}
	};

	const { connection } = context;

	if (connection !== "none") {
		logger.info("connection", CONNECTION_LINES[connection], { connection });
	}

	if (connection === "mcp") {
		void server.start();
	}

	const setup = { store, config, path: started.path, providers: context.providers, logger, lists };

	return { ready, connect, toMainMenu, start, stop, pause, resume, quit, ...setupCalls({ ...setup, limits }), ...signInCalls(setup), status: () => store.status(), onStatus: store.listen, onEvent, setLimits, useConfigValue };
}
