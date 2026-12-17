// Session store: docs/design/core/bridge-window/control/session-store.md

import type { ModelWait } from "../agents/loop.js";
import type { LogLevel } from "../log-levels.js";
import { hasPrice } from "../model/usage.js";
import { actionsFor } from "./actions.js";
import type { SessionLimits } from "./limits.js";
import type { McpServer } from "./mcp-server.js";
import type { BridgeSession, Connection, GameLink, RunPhase, RunStatus, SignInState } from "./runs.js";
import type { AppliedSetup, SetupState } from "./setup.js";

export interface SessionState {
	session: BridgeSession;
	game: GameLink;
	modelWait: ModelWait | undefined;
	connection: Connection;
	phase: RunPhase;
	turn: number | undefined;
	signIn: SignInState;
	checking: boolean;
	applied: AppliedSetup | undefined;
}

export interface StatusSources {
	server: Pick<McpServer, "state">;
	limits: Pick<SessionLimits, "status" | "reached">;
	logger: { level: LogLevel };
}

export interface SessionStore {
	get: () => Readonly<SessionState>;
	status: (patch?: Partial<SessionState>) => RunStatus;
	set: (patch: Partial<SessionState>) => void;
	refresh: () => void;
	batch: (run: () => void) => void;
	listen: (listener: (status: RunStatus) => void) => () => void;
}

function setupState({ checking, applied }: SessionState): SetupState {
	if (checking) {
		return "checking";
	}

	return applied === undefined ? "none" : "applied";
}

function modelOf(applied: AppliedSetup | undefined): RunStatus["model"] {
	if (applied === undefined || applied.mode === "end-turn-only") {
		return undefined;
	}

	const { provider, id, effort, price } = applied.model;

	return { provider, id, effort, priced: hasPrice(price) };
}

function statusOf(state: SessionState, { server, limits, logger }: StatusSources): RunStatus {
	const { session, game, modelWait, connection, phase, turn, signIn, applied } = state;
	const setup = setupState(state);

	return {
		session,
		game,
		modelWait,
		connection,
		mcpServer: server.state(),
		phase,
		setup,
		signIn,
		actions: actionsFor({ session, connection, phase, setup, signIn, reached: limits.reached() }),
		model: modelOf(applied),
		mode: applied?.mode,
		turn,
		limits: limits.status(),
		logLevel: logger.level,
	};
}

function changes(state: SessionState, patch: Partial<SessionState>): boolean {
	return (Object.keys(patch) as (keyof SessionState)[]).some((key) => patch[key] !== state[key]);
}

export function sessionStore(initial: SessionState, sources: StatusSources): SessionStore {
	let state = initial;
	let holding = false;
	let held = false;
	const listeners = new Set<(status: RunStatus) => void>();

	const status = (patch: Partial<SessionState> = {}): RunStatus => statusOf({ ...state, ...patch }, sources);

	const refresh = (): void => {
		if (holding) {
			held = true;

			return;
		}

		const snapshot = status();

		listeners.forEach((listener) => listener(snapshot));
	};

	const set = (patch: Partial<SessionState>): void => {
		if (changes(state, patch)) {
			state = { ...state, ...patch };
			refresh();
		}
	};

	const batch = (run: () => void): void => {
		holding = true;
		run();
		holding = false;

		if (held) {
			held = false;
			refresh();
		}
	};

	const listen = (listener: (status: RunStatus) => void): (() => void) => {
		listeners.add(listener);

		return () => listeners.delete(listener);
	};

	return { get: () => state, status, set, refresh, batch, listen };
}
