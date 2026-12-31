// Control layer: docs/design/core/bridge-window/control/README.md

import { endTurnOnlyRunner } from "../agents/runners/end-turn-only-runner.js";
import type { GameClient } from "../game/client.js";
import type { Knowledge } from "../knowledge.js";
import type { StartResult } from "../load-config.js";
import type { Logger } from "../log.js";
import type { SharedMemory } from "../memory/agent-memory.js";
import { currentPlayer } from "../mcp/player.js";
import type { FactsResult } from "../model/model-facts.js";
import type { ProviderDef } from "../model/providers/provider.js";
import type { Command } from "./commands/command.js";
import { COMMANDS, type CommandInput, type CommandName, type CommandReply } from "./commands/list.js";
import { type ConnectionCalls, connectionCalls } from "./connection.js";
import type { Read } from "./reads/read.js";
import { READS, type ReadInput, type ReadName, type ReadReply } from "./reads/list.js";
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
	client: GameClient;
	logger: Logger;
	knowledge: Knowledge;
	memory: SharedMemory;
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

export type ReadCall = <Name extends ReadName>(name: Name, input: ReadInput<Name>) => Promise<ReadReply<Name>>;

export type Control = SessionCalls & Pick<RunCalls, "onEvent" | "isRunOn"> & { call: Call; read: ReadCall };

const BY_NAME = new Map<string, Command>(COMMANDS.map((declared) => [declared.name, declared as Command]));

const READ_BY_NAME = new Map<string, Read>(READS.map((declared) => [declared.name, declared as Read]));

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
		modelWaits: [],
		connection: context.connection,
		mcpServer: { state: "off" },
		phase: "idle",
		turn: undefined,
		signIn: { state: "none" },
		checking: false,
		applied: started.endTurnOnly ? endTurnsOnly(context) : undefined,
	}, { limits, logger });
	const server = mcpServer(config.mcpPort, { client, player: currentPlayer(client), memory: context.memory, logger }, (mcpServer) => store.set({ mcpServer }), context.startMcp);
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

	const read = ((name: ReadName, input: unknown) => Promise.resolve((READ_BY_NAME.get(name) as Read).run(parts, input))) as ReadCall;

	return { ...session, onEvent: parts.runs.onEvent, isRunOn: parts.runs.isRunOn, call, read };
}
