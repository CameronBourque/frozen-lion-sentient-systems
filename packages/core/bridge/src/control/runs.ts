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
import { hasPrice } from "../model/usage.js";
import type { TunerClient } from "../tuner/client.js";
import { type Action, type ActionName, type Actions, type ControlResult, actionsFor } from "./actions.js";
import { type LimitChanges, type LimitName, type LimitsStatus, type SessionLimits, sessionLimits } from "./limits.js";
import { type McpServerState, type StartMcp, mcpServer } from "./mcp-server.js";
import { modelLists } from "./model-lists.js";
import { type AppliedSetup, type SetupState, buildSetup } from "./setup.js";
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
	let applied = started.endTurnOnly ? endTurnsOnly(context) : undefined;
	let checking = false;
	let signInState: SignInState = { state: "none" };
	let phase: RunPhase = "idle";
	let session: BridgeSession = "launching";
	let connection = context.connection;
	let game: GameLink = client.isConnected ? "connected" : "disconnected";
	let modelWait: ModelWait | undefined;
	let turn: number | undefined;
	// The session's spend when the run started, so the stop can name the run's.
	let spendAtStart: Spend = { tokens: 0, cost: 0 };
	const listeners = new Set<(status: RunStatus) => void>();
	const limits = sessionLimits(config.limits);
	const runHold = runPause();
	const server = mcpServer(config.mcpPort, { client, player: localPlayer(client), memory: context.memory, logger }, () => changed(), context.startMcp);
	const lists = modelLists({ config, providers: context.providers, facts: context.facts, logger, now: context.now });
	const heldKeys = new Map<Provider, string>();

	const setupState = (): SetupState => {
		if (checking) {
			return "checking";
		}

		return applied === undefined ? "none" : "applied";
	};

	const playsModel = (setup: AppliedSetup | undefined): setup is AppliedSetup => setup !== undefined && setup.mode !== "end-turn-only";

	const actionState = () => ({ session, connection, phase, setup: setupState(), signIn: signInState, reached: limits.reached() });

	const runSpend = (): Spend => ({ tokens: limits.spend.tokens - spendAtStart.tokens, cost: limits.spend.cost - spendAtStart.cost });

	const status = (): RunStatus => ({
		session,
		game,
		modelWait,
		connection,
		mcpServer: server.state(),
		phase,
		setup: setupState(),
		signIn: signInState,
		actions: actionsFor(actionState()),
		model: playsModel(applied) ? { provider: applied.model.provider, id: applied.model.id, effort: applied.model.effort, priced: hasPrice(applied.model.price) } : undefined,
		mode: applied?.mode,
		turn,
		limits: limits.status(),
		logLevel: logger.level,
	});

	const changed = (): void => {
		const snapshot = status();

		listeners.forEach((listener) => listener(snapshot));
	};

	const setPhase = (next: RunPhase): void => {
		phase = next;
		changed();
	};

	const onStatus = (listener: (status: RunStatus) => void): (() => void) => {
		listeners.add(listener);

		return () => listeners.delete(listener);
	};

	const setGame = (next: GameLink): void => {
		game = next;
		changed();
	};

	client.on("connected", () => setGame("connected"));
	client.on("disconnected", () => setGame("disconnected"));

	// The runner reports on each call, so only a change sends the status.
	const setModelWait = (next: ModelWait | undefined): void => {
		if (next !== modelWait) {
			modelWait = next;
			changed();
		}
	};

	const ready = (): void => {
		if (session === "launching") {
			session = "ready";
			changed();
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
		if (afterStop === "exit") {
			session = "quitting";
		}

		setPhase("stopping");
		logger.info("stopping", "Stopping once the Lua command in progress ends. Press Ctrl+C to exit at once.");
		await agents?.stop();
		agents = undefined;
		// The stop ended the turns' waits, so the next run starts unpaused.
		runHold.resume();
		logger.warn("stopped", `Stopped the run: ${reason}. The run spent ${describeSpend(runSpend())}`, { reason, ...runSpend() });

		if (afterStop === "exit") {
			await exit();
		}

		setPhase("idle");
	};

	const actionNow = (name: ActionName): Action => actionsFor(actionState())[name];

	// A turn count reached during a stop gets the stop in progress.
	let stopping = Promise.resolve();

	const endRun = (reason: string): Promise<void> => {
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
			setPhase("paused");
		}
	};

	const resume = (): void => {
		if (actionNow("resume").acts) {
			runHold.resume();
			logger.info("resumed", "Resumed the run");
			setPhase("running");
		}
	};

	let quitting: Promise<void> | undefined;

	const quit = (reason: string): Promise<void> => {
		if (!actionNow("quit").acts) {
			return quitting ?? stopping;
		}

		afterStop = "exit";
		session = "quitting";
		changed();
		quitting = endRun(reason).then(exit);

		return quitting;
	};

	const onTurnEnded = (): void => {
		const reached = limits.turnEnded();

		if (reached === undefined) {
			changed();
		} else {
			void endRun(reached);
		}
	};

	const applyLimits = (change: () => ControlResult): ControlResult => {
		const action = actionNow("limits");
		const result = action.acts ? change() : { ok: false as const, errors: [action.reason] };

		if (result.ok) {
			changed();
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
		const reports = { onTurnEnded, onStopRun, onGameOver, onSpend: changed, onModelWait: setModelWait };

		agents = turnSignal({ client, logger, runner, model, journalEntries: config.journalEntries, limits: limits.limits, sessionSpend: limits.spend, now: context.now, pause: runHold, knowledge: context.knowledge, memory: context.memory, ...reports });
		setPhase("running");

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
			await playTurns(applied as AppliedSetup);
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

		checking = true;
		changed();

		const built = await buildSetup(config, context.providers, lists.read, choice);

		checking = false;
		built.warnings.forEach((warning) => logger.warn("model_warning", warning));

		if (!built.ok) {
			changed();

			return { ok: false, errors: built.errors, problems: built.problems };
		}

		const after = actionNow("setup");

		if (!after.acts) {
			changed();

			return { ok: false, errors: [after.reason], problems: {} };
		}

		applied = built.setup;

		if (save) {
			saveSetup(built.setup.model);
		}

		logChosen(logger, built.setup.model);
		warnSpend(built.setup.model);
		changed();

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

		signInState = { state: "waiting" };
		changed();

		const result = await signInToPlan({ providers: context.providers, logger }, provider);

		// A sign-in, even one that fails, may change the tokens a list needs.
		lists.forget();
		signInState = result.ok ? { state: "none" } : { state: "failed", provider, error: result.errors.join(" ") };
		changed();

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

		if (connection !== next) {
			const was = connection;

			connection = next;
			logger.info("connection", CONNECTION_LINES[next], { connection: next });

			save?.();

			if (next === "mcp") {
				void server.start();
			} else if (was === "mcp") {
				void server.close();
			} else {
				changed();
			}
		}

		return { ok: true };
	};

	const connect: Control["connect"] = (kind, { save }) => choose("connect", kind, save ? () => saveChosen(kind) : undefined);

	const toMainMenu = (): ControlResult => choose("main-menu", "none");

	const onEvent = (event: CoreEvent): void => {
		if (event.type === "turn" && event.turn !== undefined && event.turn !== turn) {
			turn = event.turn;
			changed();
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

	if (connection !== "none") {
		logger.info("connection", CONNECTION_LINES[connection], { connection });
	}

	if (connection === "mcp") {
		void server.start();
	}

	return { ready, connect, toMainMenu, start, stop, pause, resume, quit, applySetup, setApiKey, setKeepSignIn, signIn, ...options, status, onStatus, onEvent, setLimits, useConfigValue };
}
