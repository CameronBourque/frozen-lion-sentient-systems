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
import type { Command } from "./commands/command.js";
import { COMMANDS, type CommandInput, type CommandName, type CommandReply } from "./commands/list.js";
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
	started: Pick<Extract<StartResult, { ok: true }>, "settings" | "endTurnOnly">;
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

export interface ControlParts {
	runs: RunCalls;
	connection: ConnectionCalls;
	limits: LimitsCalls;
	setup: SetupCalls;
	signIn: SignInCalls;
}

export type Call = <Name extends CommandName>(name: Name, input: CommandInput<Name>) => Promise<CommandReply<Name>>;

export type Control = SessionCalls & Pick<RunCalls, "onEvent"> & Omit<SetupCalls, "applySetup" | "setApiKey"> & Omit<SignInCalls, "signIn"> & { call: Call };

const BY_NAME = new Map<string, Command>(COMMANDS.map((declared) => [declared.name, declared as Command]));

function endTurnsOnly({ started, logger }: ControlContext): AppliedSetup {
	logger.info("end_turn_only", "Agents will end each turn with force and call no model, because of --end-turn-only");

	return { model: started.settings.config.model, mode: "end-turn-only", runner: endTurnOnlyRunner() };
}

export function createControl(context: ControlContext): Control {
	const { started, client, logger, providers } = context;
	const { config } = started.settings;
	const limits = sessionLimits(started.settings);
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
	const setup = { store, settings: started.settings, providers, logger, lists };
	const { knowledge, memory, now, exit, exitAfterStop } = context;

	const session = sessionCalls({ store, client });
	const parts: ControlParts = {
		runs: runCalls({ store, limits, server, client, logger, config, knowledge, memory, now, exit, exitAfterStop }),
		connection: connectionCalls({ store, server, settings: started.settings, logger }),
		limits: limitsCalls({ store, limits }),
		setup: setupCalls({ ...setup, limits }),
		signIn: signInCalls(setup),
	};

	const call = ((name: CommandName, input: unknown) => {
		const action = store.status().actions[name];

		return Promise.resolve(action.acts ? (BY_NAME.get(name) as Command).run(parts, input) : { ok: false, errors: [action.reason] });
	}) as Call;

	const { setupOptions, signInOptions, apiKey, savedSetup, modelOptions } = parts.setup;
	const { setKeepSignIn, keepSignIn } = parts.signIn;

	return { ...session, onEvent: parts.runs.onEvent, setupOptions, signInOptions, apiKey, savedSetup, modelOptions, setKeepSignIn, keepSignIn, call };
}
