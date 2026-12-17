// Control layer: docs/design/core/bridge-window/control/README.md

import { endTurnOnlyRunner } from "../agents/runners/end-turn-only-runner.js";
import type { Knowledge } from "../knowledge.js";
import type { StartResult } from "../load-config.js";
import type { Logger } from "../log.js";
import type { MemorySource } from "../mcp/context.js";
import { localPlayer } from "../mcp/player.js";
import type { FactsResult } from "../model/model-facts.js";
import type { ProviderDef } from "../model/providers/provider.js";
import type { TunerClient } from "../tuner/client.js";
import { type ConnectionCalls, connectionCalls } from "./connection.js";
import { type LimitsCalls, limitsCalls, sessionLimits } from "./limits.js";
import { type StartMcp, mcpServer } from "./mcp-server.js";
import { modelLists } from "./model-lists.js";
import { type RunCalls, runCalls } from "./runs.js";
import { type Connection, sessionStore } from "./session-store.js";
import { type SessionCalls, sessionCalls } from "./session.js";
import { type AppliedSetup, type SetupCalls, setupCalls } from "./setup.js";
import { type SignInCalls, signInCalls } from "./sign-in.js";

export interface ControlContext {
	started: Pick<Extract<StartResult, { ok: true }>, "config" | "path" | "settings" | "endTurnOnly">;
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

export type Control = SessionCalls & RunCalls & ConnectionCalls & LimitsCalls & SetupCalls & SignInCalls;

function endTurnsOnly({ started, logger }: ControlContext): AppliedSetup {
	logger.info("end_turn_only", "Agents will end each turn with force and call no model, because of --end-turn-only");

	return { model: started.config.model, mode: "end-turn-only", runner: endTurnOnlyRunner() };
}

export function createControl(context: ControlContext): Control {
	const { started, client, logger, providers } = context;
	const { config, path } = started;
	const limits = sessionLimits(config.limits);
	const lists = modelLists({ config, providers, facts: context.facts, logger, now: context.now });
	const store = sessionStore({
		session: "launching",
		game: "disconnected",
		modelWait: undefined,
		connection: context.connection,
		mcpServer: { state: "off" },
		phase: "idle",
		turn: undefined,
		signIn: { state: "none" },
		checking: false,
		applied: started.endTurnOnly ? endTurnsOnly(context) : undefined,
	}, { limits, logger });
	const server = mcpServer(config.mcpPort, { client, player: localPlayer(client), memory: context.memory, logger }, (mcpServer) => store.set({ mcpServer }), context.startMcp);
	const setup = { store, config, path, settings: started.settings, providers, logger, lists };
	const { knowledge, memory, now, exit, exitAfterStop } = context;

	return {
		...sessionCalls({ store, client }),
		...runCalls({ store, limits, server, client, logger, config, knowledge, memory, now, exit, exitAfterStop }),
		...connectionCalls({ store, server, settings: started.settings, logger }),
		...limitsCalls({ store, limits, path, logger }),
		...setupCalls({ ...setup, limits }),
		...signInCalls(setup),
	};
}
