// Runs and their status: docs/design/core/bridge-window/control/runs.md

import { endTurnOnlyRunner } from "../agents/runners/end-turn-only-runner.js";
import { runPause } from "../agents/pause.js";
import { type Spend, describeSpend, spendWarnings } from "../agents/spend.js";
import { type TurnSignal, turnSignal } from "../agents/turn-signal.js";
import type { ModelWait } from "../agents/loop.js";
import { resync } from "../connect.js";
import type { ConnectionKind, ModelSetting, Provider } from "../config.js";
import type { CoreEvent } from "../events.js";
import type { Knowledge } from "../knowledge.js";
import { type StartResult, saveApiKey, saveConnection, saveLimits, saveModel } from "../load-config.js";
import type { Logger } from "../log.js";
import type { LogLevel } from "../log-levels.js";
import type { MemorySource } from "../mcp/context.js";
import { localPlayer } from "../mcp/player.js";
import type { FactsResult } from "../model/model-facts.js";
import { type ProviderDef } from "../model/providers/provider.js";
import { runModeLabel } from "../model/run-modes.js";
import { type ListedFor, type ModelList, type RunModeOption, type SetupChoice, type SetupProblems, type SignInOption, setupOptions, signInOptions } from "../model/setup.js";
import type { TunerClient } from "../tuner/client.js";
import type { Action, ActionName, Actions, ControlResult } from "./actions.js";
import { type LimitChanges, type LimitName, type LimitsStatus, type SessionLimits, sessionLimits } from "./limits.js";
import { type McpServerState, type StartMcp, mcpServer } from "./mcp-server.js";
import { modelLists } from "./model-lists.js";
import { type AppliedSetup, type SetupState, buildSetup } from "./setup.js";
import { type SessionState, sessionStore } from "./session-store.js";
import { keepPlanSignIn, noPlanReason, planSignInOf, signInToPlan } from "./sign-in.js";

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

export type SavedSetup = Omit<ModelSetting, "price">;

export type ApplySetupResult =
	| { ok: true }
	| { ok: false; errors: string[]; problems: SetupProblems };

export interface Control extends Pick<SessionLimits, "useConfigValue"> {
	setLimits: (changes: LimitChanges, options: { save: boolean }) => ControlResult;
	ready: () => void;
	connect: (kind: ConnectionKind, options: { save: boolean }) => ControlResult;
	toMainMenu: () => ControlResult;
	start: () => Promise<void>;
	stop: (reason: string) => Promise<void>;
	pause: () => void;
	resume: () => void;
	quit: (reason: string) => Promise<void>;
	applySetup: (choice: SetupChoice, options: { save: boolean }) => Promise<ApplySetupResult>;
	setApiKey: (provider: Provider, key: string) => ControlResult;
	setKeepSignIn: (keep: boolean) => void;
	signIn: (provider: Provider) => Promise<ControlResult>;
	setupOptions: () => RunModeOption[];
	apiKey: (provider: Provider) => string;
	keepSignIn: () => boolean;
	savedSetup: () => SavedSetup;
	signInOptions: (picked: Pick<ListedFor, "mode" | "provider">) => Promise<SignInOption[]>;
	modelOptions: ModelList;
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

// checkSetup refuses a setup with no effort.
function logChosen(logger: Logger, { mode, provider, id, effort }: ModelSetting): void {
	logger.info("model_chosen", `Agents use ${provider} ${id} in ${runModeLabel(mode)} mode, with ${effort} effort`, { mode, provider, id, effort });
}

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
	const heldKeys = new Map<Provider, string>();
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

	const actionNow = (name: ActionName, patch: Partial<SessionState> = {}): Action => store.status(patch).actions[name];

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

	const warnSpend = (model: ModelSetting): void => {
		spendWarnings(limits.limits(), model.price).forEach((warning) => logger.warn("spend_warning", warning));
	};

	// The start action acts only with a setup applied.
	const start = async (): Promise<void> => {
		if (actionNow("start").acts) {
			await playTurns(store.get().applied as AppliedSetup);
		}
	};

	const saveHeldKey = (provider: Provider, key: string): void => {
		const error = saveApiKey(started.path, provider, key);

		if (error === undefined) {
			heldKeys.delete(provider);
		} else {
			logger.warn("api_key_warning", error);
		}
	};

	const saveSetup = (model: ModelSetting): void => {
		const error = saveModel(started.path, model);

		if (error === undefined) {
			config.model = model;
		} else {
			logger.warn("model_warning", error);
		}

		// checkSetup refuses a setup with no provider.
		const provider = model.provider as Provider;
		const held = heldKeys.get(provider);

		if (held !== undefined) {
			saveHeldKey(provider, held);
		}
	};

	const setApiKey = (provider: Provider, key: string): ControlResult => {
		const action = actionNow("setup");
		const trimmed = key.trim();

		if (!action.acts) {
			return { ok: false, errors: [action.reason] };
		}

		if (trimmed === "") {
			return { ok: false, errors: [`The API key for ${provider} is empty`] };
		}

		config.providers = { ...config.providers, [provider]: { ...config.providers[provider], apiKey: trimmed } };
		heldKeys.set(provider, trimmed);
		lists.forget();
		logger.info("api_key_set", `Holding an API key for ${provider}. A saved setup with ${provider} writes it to the config file`, { provider });

		return { ok: true };
	};

	const applySetup = async (choice: SetupChoice, { save }: { save: boolean }): Promise<ApplySetupResult> => {
		const before = actionNow("setup");

		if (!before.acts) {
			return { ok: false, errors: [before.reason], problems: {} };
		}

		store.set({ checking: true });

		const built = await buildSetup(config, context.providers, lists.read, choice);

		built.warnings.forEach((warning) => logger.warn("model_warning", warning));

		if (!built.ok) {
			store.set({ checking: false });

			return { ok: false, errors: built.errors, problems: built.problems };
		}

		const after = actionNow("setup", { checking: false });

		if (!after.acts) {
			store.set({ checking: false });

			return { ok: false, errors: [after.reason], problems: {} };
		}

		if (save) {
			saveSetup(built.setup.model);
		}

		logChosen(logger, built.setup.model);
		warnSpend(built.setup.model);
		store.set({ checking: false, applied: built.setup });

		return { ok: true };
	};

	// The tokens stay where they are, so the lists and the status keep theirs.
	const setKeepSignIn = (keep: boolean): void => keepPlanSignIn({ config, path: started.path, providers: context.providers, logger }, keep);

	const signIn = async (provider: Provider): Promise<ControlResult> => {
		const action = actionNow("sign-in");

		if (!action.acts) {
			return { ok: false, errors: [action.reason] };
		}

		if (planSignInOf(context.providers, provider) === undefined) {
			return { ok: false, errors: [noPlanReason(provider)] };
		}

		store.set({ signIn: { state: "waiting" } });

		const result = await signInToPlan({ providers: context.providers, logger }, provider);

		// A sign-in, even one that fails, may change the tokens a list needs.
		lists.forget();
		store.set({ signIn: result.ok ? { state: "none" } : { state: "failed", provider, error: result.errors.join(" ") } });

		return result;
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

	const options: Pick<Control, "setupOptions" | "apiKey" | "keepSignIn" | "savedSetup" | "signInOptions" | "modelOptions"> = {
		setupOptions: () => setupOptions(config, context.providers),
		apiKey: (provider) => config.providers[provider]?.apiKey ?? "",
		keepSignIn: () => config.keepPlanSignIn === true,
		savedSetup: () => {
			const { mode, provider, id, effort } = config.model;

			return { mode, provider, id, effort };
		},
		signInOptions: ({ mode, provider }) => signInOptions(config, context.providers, mode, provider),
		modelOptions: lists.read,
	};

	const { connection } = context;

	if (connection !== "none") {
		logger.info("connection", CONNECTION_LINES[connection], { connection });
	}

	if (connection === "mcp") {
		void server.start();
	}

	return { ready, connect, toMainMenu, start, stop, pause, resume, quit, applySetup, setApiKey, setKeepSignIn, signIn, ...options, status: () => store.status(), onStatus: store.listen, onEvent, setLimits, useConfigValue };
}
