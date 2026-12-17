// Starts and stops the agents' runs, and reports their status with the session
// and the game and model links, for the console and the bridge window alike.
// docs/design/core/bridge-window/control/runs.md has the design.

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

// exit closes the bridge. exitAfterStop exits it once any run stops, for a
// bridge that nobody is there to start again. startMcp serves the MCP server,
// over HTTP unless a test passes its own.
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

// idle while no run plays. paused while a run is held between its steps. The
// setup is apart from the phase, in the status's setup.
export type RunPhase = "idle" | "running" | "paused" | "stopping";

// launching until the front end is attached, and quitting once the bridge
// decides to exit, apart from the run's phase.
export type BridgeSession = "launching" | "ready" | "quitting";

// Connected between the tuner's handshake and the next disconnect.
export type GameLink = "connected" | "disconnected";

// none while the Main menu asks.
export type Connection = ConnectionKind | "none";

// The last sign-in to a plan: waiting while it runs, which may wait on the
// browser, and failed with its provider and reason when it failed, so a front
// end that got its reply before the browser shows why. none before any, and
// after one that worked.
export type SignInState =
	| { state: "none" }
	| { state: "waiting" }
	| { state: "failed"; provider: Provider; error: string };

// modelWait is the model call that failed and waits to be made again, and
// undefined while none waits.
// model and mode are the applied setup's, and undefined until one is applied.
// priced says whether the model has a price, since a cost limit counts only
// what a price gives.
// turn is the last game turn an agent's turn signal named. limits are the ones
// that apply now, with what the session has counted toward them. logLevel is
// the noisiest level the logger writes, so a front end knows what the log
// holds.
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

// The config file's model as a choice, with a blank provider while none is
// saved.
export type SavedSetup = Omit<ModelSetting, "price">;

// problems names the field each error is about, when there is one.
export type ApplySetupResult =
	| { ok: true }
	| { ok: false; errors: string[]; problems: SetupProblems };

// Each call but ready, status, onStatus, onEvent, and the option reads does
// nothing while its action in the status doesn't act. Each call that can refuse
// returns a ControlResult with the action's reason. The option reads,
// setupOptions, signInOptions, and modelOptions, give the menus and the form
// their choices, apiKey the key that a provider plays on, and keepSignIn the
// saved answer to keeping a plan's sign-in, and savedSetup the config file's
// model. modelOptions reads from the lists that applySetup checks against too.
// connect chooses who plays the turns, and saves the choice to the config file
// with save, and toMainMenu chooses none, and both keep the applied setup.
// applySetup checks a choice and applies it for the next start, and saves its
// model to the config file with save, and its provider's held key. setApiKey
// holds a key for the session, as the setup action allows. setLimits saves its
// values with save. setKeepSignIn saves whether to keep a plan's sign-in, and
// moves the plan's tokens on or off the disk at once, as no action blocks.
// signIn signs in to the provider's plan. It refuses before it waits, and logs
// why a sign-in that ran failed. start plays the applied setup.
// pause holds a run that plays, and resume plays a paused one on. stop resolves
// once the run has stopped. quit stops the run, then exits the bridge. onEvent
// passes the core mod's events to the run's turns. onStatus calls the listener
// with the status on each change, and returns a call that stops it. setLimits
// and useConfigValue set the limits for the session, as limits.ts says. ready
// marks the front end attached, and does nothing after the launch.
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

// With --end-turn-only, no model plays, so the bridge asks for no model and
// spends nothing. docs/design/agents/turn-loop/README.md#runners has the
// design.
function endTurnsOnly({ started, logger }: ControlContext): AppliedSetup {
	logger.info("end_turn_only", "Agents will end each turn with force and call no model, because of --end-turn-only");

	return { model: started.config.model, mode: "end-turn-only", runner: endTurnOnlyRunner() };
}

const CONNECTION_LINES: Record<Connection, string> = {
	none: "Back at the Main menu. No agent plays the turns",
	agent: "The built-in agent plays the turns",
	mcp: "An MCP client plays the turns",
};

// A setup always names its effort, since checkSetup refuses one with none.
function logChosen(logger: Logger, { mode, provider, id, effort }: ModelSetting): void {
	logger.info("model_chosen", `Agents use ${provider} ${id} in ${runModeLabel(mode)} mode, with ${effort} effort`, { mode, provider, id, effort });
}

export function createControl(context: ControlContext): Control {
	const { started, client, logger } = context;
	const { config } = started;
	// The run's turns. Undefined when no run plays.
	let agents: TurnSignal | undefined;
	// What the next start plays. Undefined until a setup is applied. Apart from
	// config.model, which is the config file's. --end-turn-only applies its
	// own.
	let applied = started.endTurnOnly ? endTurnsOnly(context) : undefined;
	// While a setup is checked.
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
	// The control layer pauses and resumes the run, and the turns read it.
	const runHold = runPause();
	// Serves the MCP tools while the connection is MCP, for the local player.
	const server = mcpServer(config.mcpPort, { client, player: localPlayer(client), memory: context.memory, logger }, () => changed(), context.startMcp);
	const lists = modelLists({ config, providers: context.providers, facts: context.facts, logger, now: context.now });
	// The keys that setApiKey set, by provider, that no saved setup has
	// written to the config file yet.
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

	// The runner reports it on each model call, so only a change sends the
	// status.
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
	// What follows a stop: the run goes idle, or the bridge exits. A bridge
	// with nobody to start a run again exits after each stop, and a quit asks
	// for the exit, also while a stop is in progress. A bridge that exits never
	// shows the run idle first, since no key acts after the exit.
	let afterStop: "idle" | "exit" = context.exitAfterStop ? "exit" : "idle";

	// Closes the MCP server first, so no request is cut off mid-reply.
	const exit = (): Promise<void> => {
		exiting ??= server.close().then(() => context.exit());

		return exiting;
	};

	// Sends no end turn, so the game waits on the agent's turn, and the next
	// start resumes it. docs/design/agents/turn-loop/stopping.md has the
	// design.
	const stopRun = async (reason: string): Promise<void> => {
		if (afterStop === "exit") {
			session = "quitting";
		}

		setPhase("stopping");
		logger.info("stopping", "Stopping once the Lua command in progress ends. Press Ctrl+C to exit at once.");
		// Each turn waits for its Lua command, so the caller can close the
		// client after them. The client stays open for the next run.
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

	// Each call that a front end makes acts only when its action does, so a
	// call and the status never disagree.
	const actionNow = (name: ActionName): Action => actionsFor(actionState())[name];

	// A turn that ends while the run stops may reach the turn count, and gets
	// the stop in progress.
	let stopping = Promise.resolve();

	// The bridge's own stops: a quit, the turn count, a turn, the game's end,
	// and the exit line. They read only the phase, so a quit, which sets the
	// session first, still stops the run.
	const endRun = (reason: string): Promise<void> => {
		if (phase === "running" || phase === "paused") {
			stopping = stopRun(reason);
		}

		return stopping;
	};

	const stop = (reason: string): Promise<void> => actionNow("stop").acts ? endRun(reason) : stopping;

	// A model call in progress finishes, and the run holds at its next step.
	// docs/design/agents/turn-loop/stopping.md#pause has the design.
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

	// Undefined until the first quit. A quit while the bridge quits gets the
	// quit or the stop that exits it.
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

	// A refused value changes nothing, so it sends no status. A change while
	// the limits action doesn't act is refused with its reason.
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

	// Starts a run: a new turn signal plays each agent's turn with the runner.
	// A connected game is asked again for the turn in progress. On the first
	// start, the connect asks instead.
	const playTurns = async ({ runner, model }: AppliedSetup): Promise<void> => {
		// The turn's turn_stopped or turn_failed warning already holds the
		// reason, so the stopped line points to it instead of repeating it.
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

	// A key that can't be saved stays held, so the next saved setup tries
	// again.
	const saveHeldKey = (provider: Provider, key: string): void => {
		const error = saveApiKey(started.path, provider, key);

		if (error === undefined) {
			heldKeys.delete(provider);
		} else {
			logger.warn("api_key_warning", error);
		}
	};

	// Saves the model only once it is applied, with its provider's held key.
	// A save that fails still plays the setup.
	const saveSetup = (model: ModelSetting): void => {
		const error = saveModel(started.path, model);

		if (error === undefined) {
			config.model = model;
		} else {
			logger.warn("model_warning", error);
		}

		// An applied setup always names its provider, since checkSetup refuses
		// one with none.
		const provider = model.provider as Provider;
		const held = heldKeys.get(provider);

		if (held !== undefined) {
			saveHeldKey(provider, held);
		}
	};

	// The key goes into the config in memory, as a key from the environment
	// does, so the provider is ready and its models list. The kept lists drop,
	// since a new key can list other models. The log names only the provider.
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

	// A refused setup changes nothing. The action is read again after the
	// check, since a quit may come during it.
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

	// A refused sign-in returns before it waits, so the status shows waiting
	// only for one that runs.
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

	// A save that fails still switches, for this session only. The Main menu
	// saves nothing, so the next launch opens on the last connection chosen.
	const saveChosen = (kind: ConnectionKind): void => {
		const error = saveConnection(started.path, kind);

		if (error === undefined) {
			config.connection = kind;
		} else {
			logger.warn("connection_warning", error);
		}
	};

	// Sets the connection while its action acts, and calls save after a
	// switch. A choice of the one that is already chosen changes nothing. The
	// MCP server starts with MCP and closes when the connection leaves it, and
	// its change sends the status.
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

	// The turn's own promise never rejects, so nothing waits on it. The turns
	// cancel on the exit line first, so the stop writes no final metrics. A
	// bridge that exits after its stop has nobody to load another game, so its
	// run ends there too.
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

	// The setup module's options, with the config file and the providers.
	// apiKey gives the key in the config in memory, which holds a held key and
	// one from the environment too. keepSignIn reads a blank answer as no, as
	// the console's question starts on No.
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

	// The launch's connection, which the front end chose before it attached.
	// It saves nothing, since the saved one or a launch flag chose it.
	if (connection !== "none") {
		logger.info("connection", CONNECTION_LINES[connection], { connection });
	}

	if (connection === "mcp") {
		void server.start();
	}

	return { ready, connect, toMainMenu, start, stop, pause, resume, quit, applySetup, setApiKey, setKeepSignIn, signIn, ...options, status, onStatus, onEvent, setLimits, useConfigValue };
}
