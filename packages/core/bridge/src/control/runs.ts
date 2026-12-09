// Starts and stops the agents' runs, and reports their status with the session
// and the game link, for the console and the bridge window alike.
// docs/design/core/bridge-window/runs.md has the design.

import { endTurnOnlyRunner } from "../agents/runners/end-turn-only-runner.js";
import { runPause } from "../agents/pause.js";
import type { AgentRunner } from "../agents/runners/shared.js";
import { type Spend, describeSpend, noSpend, spendWarnings } from "../agents/spend.js";
import { type TurnSignal, turnSignal } from "../agents/turn-signal.js";
import { resync } from "../connect.js";
import type { ModelSetting } from "../config.js";
import type { CoreEvent } from "../events.js";
import type { Knowledge } from "../knowledge.js";
import type { StartResult } from "../load-config.js";
import type { Logger } from "../log.js";
import type { MemorySource } from "../mcp/context.js";
import { type ChooseIo, chooseModel } from "../model/choose.js";
import type { RunMode } from "../model/providers/provider.js";
import { agentRunner } from "../model/target.js";
import type { TunerClient } from "../tuner/client.js";
import { type Action, type ActionName, type Actions, actionsFor } from "./actions.js";
import { type LimitName, type LimitsStatus, type SessionLimits, type SetLimitsResult, sessionLimits } from "./limits.js";

// exit closes the bridge. exitAfterStop exits it once any run stops, for a
// bridge that nobody is there to start again.
export interface ControlContext {
	started: Pick<Extract<StartResult, { ok: true }>, "config" | "path" | "mcp" | "endTurnOnly" | "turns">;
	client: TunerClient;
	logger: Logger;
	knowledge: Knowledge;
	memory: MemorySource;
	choose: ChooseIo;
	exit: () => Promise<void> | void;
	exitAfterStop: boolean;
	now: () => Date;
}

// setup until a model is chosen, or while one is chosen. idle between runs,
// and when agents can't play. paused while a run is held between its steps.
export type RunPhase = "setup" | "idle" | "running" | "paused" | "stopping";

// launching until the front end is attached, and quitting once the bridge
// decides to exit, apart from the run's phase.
export type BridgeSession = "launching" | "ready" | "quitting";

// Connected between the tuner's handshake and the next disconnect.
export type GameLink = "connected" | "disconnected";

// model and mode are undefined until agents can play. turn is the last game
// turn an agent's turn signal named. limits are the ones that apply now.
export interface RunStatus {
	session: BridgeSession;
	game: GameLink;
	phase: RunPhase;
	actions: Actions;
	model: Pick<ModelSetting, "provider" | "id" | "effort"> | undefined;
	mode: RunMode | "end-turn-only" | undefined;
	turn: number | undefined;
	spend: Spend;
	limits: LimitsStatus;
}

// Each call but ready, status, onStatus, and onEvent does nothing while its
// action in the status doesn't act, and setLimits and setTurns return the
// action's reason. start returns false when the person quits the picker, and
// does nothing while the picker asks. pause holds a run that plays, and resume
// plays a paused one on. stop resolves once the run has stopped. quit stops
// the run, then exits the bridge. onEvent passes the core mod's events to the
// run's turns. onStatus calls the listener with the status on each change, and
// returns a call that stops it. setLimits, useConfigValue, and setTurns set
// the limits for the session, as limits.ts says. ready marks the front end
// attached, and does nothing after the launch.
export interface Control extends Pick<SessionLimits, "setLimits" | "useConfigValue" | "setTurns"> {
	ready: () => void;
	start: () => Promise<boolean>;
	stop: (reason: string) => Promise<void>;
	pause: () => void;
	resume: () => void;
	quit: (reason: string) => Promise<void>;
	status: () => RunStatus;
	onStatus: (listener: (status: RunStatus) => void) => () => void;
	onEvent: (event: CoreEvent) => void;
}

export function createControl(context: ControlContext): Control {
	const { started, client, logger } = context;
	const { config, turns } = started;
	// The run's turns. Undefined when no run plays.
	let agents: TurnSignal | undefined;
	// What the agents play with. Undefined until a model is chosen, and when
	// agents can't play.
	let runner: AgentRunner | undefined;
	let mode: RunStatus["mode"];
	let phase: RunPhase = "setup";
	let session: BridgeSession = "launching";
	let game: GameLink = client.isConnected ? "connected" : "disconnected";
	let turn: number | undefined;
	// Each run counts its own spend, so a run's limits count from its start.
	let runSpend = noSpend();
	const listeners = new Set<(status: RunStatus) => void>();
	const limits = sessionLimits(config.limits);
	// The control layer pauses and resumes the run, and the turns read it.
	const runHold = runPause();

	// --turns was checked as it was read.
	if (turns !== undefined) {
		limits.setTurns(turns);
	}

	const status = (): RunStatus => ({
		session,
		game,
		phase,
		actions: actionsFor(session, phase),
		model: mode === undefined || mode === "end-turn-only" ? undefined : { provider: config.model.provider, id: config.model.id, effort: config.model.effort },
		mode,
		turn,
		spend: { ...runSpend },
		limits: limits.status(),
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

	const exit = (): Promise<void> => {
		exiting ??= Promise.resolve(context.exit());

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
		limits.countAgain();
		logger.warn("stopped", `Stopped the run: ${reason}. The run spent ${describeSpend(runSpend)}`, { reason, ...runSpend });

		if (afterStop === "exit") {
			await exit();
		}

		setPhase("idle");
	};

	// Each call that a front end makes acts only when its action does, so a
	// call and the status never disagree.
	const actionNow = (name: ActionName): Action => actionsFor(session, phase)[name];

	// A turn that ends while the run stops may reach the turn count, and gets
	// the stop in progress.
	let stopping = Promise.resolve();

	// The bridge's own stops: a quit, the turn count, a turn, and the game's
	// end. They read only the phase, so a quit, which sets the session first,
	// still stops the run.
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
		const count = limits.turnEnded();

		if (count === undefined) {
			changed();
		} else {
			void endRun(`The agents played the turn count of ${count}`);
		}
	};

	// A refused value changes nothing, so it sends no status. A change while
	// the limits action doesn't act is refused with its reason.
	const applyLimits = (change: () => SetLimitsResult): SetLimitsResult => {
		const action = actionNow("limits");
		const result = action.acts ? change() : { ok: false as const, errors: [action.reason] };

		if (result.ok) {
			changed();
		}

		return result;
	};

	const setLimits: Control["setLimits"] = (changes) => applyLimits(() => limits.setLimits(changes));
	const setTurns: Control["setTurns"] = (count) => applyLimits(() => limits.setTurns(count));

	const useConfigValue = (name: LimitName): void => {
		applyLimits(() => {
			limits.useConfigValue(name);

			return { ok: true };
		});
	};

	// Starts a run: a new turn signal plays each agent's turn with the runner.
	// A connected game is asked again for the turn in progress. On the first
	// start, the connect asks instead.
	const playTurns = async (runner: AgentRunner): Promise<void> => {
		// The turn's turn_stopped or turn_failed warning already holds the
		// reason, so the stopped line points to it instead of repeating it.
		const onStopRun = (): void => {
			void endRun("A turn stopped the run, as its warning says");
		};

		const onGameOver = (reason: string): void => {
			void endRun(reason);
		};

		runSpend = noSpend();
		limits.countAgain();
		agents = turnSignal({ client, logger, runner, model: config.model, journalEntries: config.journalEntries, limits: limits.limits, runSpend, now: context.now, pause: runHold, knowledge: context.knowledge, memory: context.memory, onTurnEnded, onStopRun, onGameOver, onSpend: changed });
		setPhase("running");

		if (client.isConnected) {
			await resync(client, logger, onEvent);
		}
	};

	// Asks for the model and builds the runner for it. Returns false when the
	// person quits the picker.
	const chooseRunner = async (): Promise<boolean> => {
		const chosen = await chooseModel(config, started.path, logger, context.choose);

		if (chosen.result === "cancelled") {
			return false;
		}

		const built = chosen.result === "play" ? agentRunner(config, chosen.mode, context.choose.providers) : { ok: false as const, error: chosen.reason };

		if (built.ok) {
			// After the picker, which may have filled in the price.
			spendWarnings(limits.limits(), config.model.price).forEach((warning) => logger.warn("spend_warning", warning));
			runner = built.runner;
			mode = config.model.mode;
		} else {
			runner = undefined;
			mode = undefined;
			logger.warn("agents_off", `Agents won't play their turns: ${built.error}`, { reason: built.error });
		}

		return true;
	};

	// After a run, the person keeps the model or picks again. Without a
	// terminal, the run keeps it. Returns false when the person quits.
	const keepOrChooseRunner = async (): Promise<boolean> => {
		const { ask } = context.choose;

		if (ask === undefined) {
			return true;
		}

		const { provider, id } = config.model;
		const row = await ask("Model", [`Use the same model, ${provider} ${id}`, "Pick a new model"], 0);

		if (row === undefined) {
			return false;
		}

		return row === 0 || await chooseRunner();
	};

	// With --end-turn-only, no model plays, so the bridge skips the picker and
	// spends nothing. docs/design/agents/turn-loop/README.md#runners has the
	// design.
	const endTurnsOnly = (): boolean => {
		logger.info("end_turn_only", "Agents will end each turn with force and call no model, because of --end-turn-only");
		runner = endTurnOnlyRunner();
		mode = "end-turn-only";

		return true;
	};

	// With --mcp, the MCP client plays the turns, so a model playing them too
	// would act on the same turn and cost model calls.
	const skipAgents = (): boolean => {
		logger.info("agents_off", "Agents won't play their turns, because the MCP client plays them with --mcp", { reason: "mcp" });

		return true;
	};

	// The first start sets up the runner, and a start after a run keeps it.
	const setUp = (first: boolean): boolean | Promise<boolean> => {
		if (started.mcp) {
			return skipAgents();
		}

		if (started.endTurnOnly) {
			return first ? endTurnsOnly() : true;
		}

		return first || runner === undefined ? chooseRunner() : keepOrChooseRunner();
	};

	let first = true;
	let choosing = false;

	// The picker asks in the setup phase, where start acts, so choosing keeps a
	// second start from asking again.
	const start = async (): Promise<boolean> => {
		if (!actionNow("start").acts || choosing) {
			return true;
		}

		choosing = true;
		setPhase("setup");

		const go = await setUp(first);

		first = false;
		choosing = false;

		if (go && runner !== undefined) {
			await playTurns(runner);
		} else {
			// A person who quits the first picker has no model yet.
			setPhase(runner === undefined && !go ? "setup" : "idle");
		}

		return go;
	};

	// The turn's own promise never rejects, so nothing waits on it.
	const onEvent = (event: CoreEvent): void => {
		if (event.type === "turn" && event.turn !== undefined && event.turn !== turn) {
			turn = event.turn;
			changed();
		}

		void agents?.onEvent(event);
	};

	return { ready, start, stop, pause, resume, quit, status, onStatus, onEvent, setLimits, useConfigValue, setTurns };
}
