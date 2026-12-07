// Starts and stops the agents' runs, for the console and the bridge window
// alike. docs/design/core/bridge-window/runs.md has the design.

import { endTurnOnlyRunner } from "../agents/runners/end-turn-only-runner.js";
import type { AgentRunner } from "../agents/runners/shared.js";
import { describeSpend, noSpend, spendWarnings } from "../agents/spend.js";
import { type TurnSignal, turnSignal } from "../agents/turn-signal.js";
import type { CoreEvent } from "../events.js";
import type { Knowledge } from "../knowledge.js";
import type { StartResult } from "../load-config.js";
import type { Logger } from "../log.js";
import type { MemorySource } from "../mcp/context.js";
import { type ChooseIo, chooseModel } from "../model/choose.js";
import { agentRunner } from "../model/target.js";
import type { TunerClient } from "../tuner/client.js";

// onStopped runs once a run has stopped, so the caller can exit.
export interface ControlContext {
	started: Pick<Extract<StartResult, { ok: true }>, "config" | "path" | "mcp" | "endTurnOnly" | "turns">;
	client: TunerClient;
	logger: Logger;
	knowledge: Knowledge;
	memory: MemorySource;
	choose: ChooseIo;
	onStopped: () => Promise<void> | void;
	now?: () => Date;
}

// start returns false when the person quits the picker. onEvent passes the core
// mod's events to the run's turns.
export interface Control {
	start: () => Promise<boolean>;
	stop: (reason: string) => Promise<void>;
	stopping: () => boolean;
	onEvent: (event: CoreEvent) => void;
}

export function createControl(context: ControlContext): Control {
	const { started, client, logger } = context;
	const { config, turns } = started;
	const now = context.now ?? (() => new Date());
	// Undefined until the model is chosen, and when agents can't play.
	let agents: TurnSignal | undefined;
	let stopping = false;
	const runSpend = noSpend();

	// Sends no end turn, so the game waits on the agent's turn, and a restart
	// resumes it. docs/design/agents/turn-loop/stopping.md has the design.
	const stop = async (reason: string): Promise<void> => {
		// A turn that ends while the bridge stops may reach the turn count.
		if (stopping) {
			return;
		}

		stopping = true;
		logger.info("stopping", "Stopping once the Lua command in progress ends. Press Ctrl+C again to exit at once.");
		// Each turn waits for its Lua command, so the caller closes the client
		// after them.
		await agents?.stop();
		logger.warn("stopped", `Stopped the bridge: ${reason}. The run spent ${describeSpend(runSpend)}`, { reason, ...runSpend });
		await context.onStopped();
	};

	const onTurnEnded = turns === undefined ? undefined : (ended: number): void => {
		if (ended === turns) {
			void stop(`The agents reached --turns ${turns}`);
		}
	};

	// Sets the agent loop to play each agent's turn with the runner.
	const playTurns = (runner: AgentRunner): void => {
		// The turn's turn_stopped or turn_failed warning already holds the
		// reason, so the stopped line points to it instead of repeating it.
		const onStopRun = (): void => {
			void stop("A turn stopped the run, as its warning says");
		};

		const onGameOver = (reason: string): void => {
			void stop(reason);
		};

		agents = turnSignal({ client, logger, runner, model: config.model, journalEntries: config.journalEntries, limits: config.limits, runSpend, now, knowledge: context.knowledge, memory: context.memory, onTurnEnded, onStopRun, onGameOver });
	};

	// Asks for the model and sets the agent loop to play each agent's turn
	// with it. Returns false when the person quits the picker.
	const startAgents = async (): Promise<boolean> => {
		const chosen = await chooseModel(config, started.path, logger, context.choose);

		if (chosen.result === "cancelled") {
			return false;
		}

		const built = chosen.result === "play" ? agentRunner(config, chosen.mode, context.choose.providers) : { ok: false as const, error: chosen.reason };

		if (built.ok) {
			// After the picker, which may have filled in the price.
			spendWarnings(config.limits, config.model.price).forEach((warning) => logger.warn("spend_warning", warning));
			playTurns(built.runner);
		} else {
			logger.warn("agents_off", `Agents won't play their turns: ${built.error}`, { reason: built.error });
		}

		return true;
	};

	// With --end-turn-only, no model plays, so the bridge skips the picker and
	// spends nothing. docs/design/agents/turn-loop/README.md#runners has the
	// design.
	const endTurnsOnly = (): Promise<boolean> => {
		logger.info("end_turn_only", "Agents will end each turn with force and call no model, because of --end-turn-only");
		playTurns(endTurnOnlyRunner());

		return Promise.resolve(true);
	};

	// With --mcp, the MCP client plays the turns, so a model playing them too
	// would act on the same turn and cost model calls.
	const skipAgents = (): Promise<boolean> => {
		logger.info("agents_off", "Agents won't play their turns, because the MCP client plays them with --mcp", { reason: "mcp" });

		return Promise.resolve(true);
	};

	const start = (): Promise<boolean> => {
		if (started.mcp) {
			return skipAgents();
		}

		return started.endTurnOnly ? endTurnsOnly() : startAgents();
	};

	// The turn's own promise never rejects, so nothing waits on it.
	const onEvent = (event: CoreEvent): void => {
		void agents?.onEvent(event);
	};

	return { start, stop, stopping: () => stopping, onEvent };
}
