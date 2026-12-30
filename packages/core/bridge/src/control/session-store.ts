// Session store: docs/design/core/bridge-window/control/session-store.md

import type { ModelWait } from "../agents/loop.js";
import type { ConnectionKind, ModelSetting, Provider } from "../config.js";
import type { LogLevel } from "../log-levels.js";
import { hasPrice } from "../model/usage.js";
import { type Actions, actionsFor } from "./actions.js";
import type { LimitsStatus, SessionLimits } from "./limits.js";
import type { McpServerState } from "./mcp-server.js";
import type { AppliedSetup, SetupState } from "./setup.js";

export type RunPhase = "idle" | "running" | "paused" | "stopping";

export type BridgeSession = "launching" | "ready" | "quitting";

export type GameLink = "connected" | "disconnected";

export type Connection = ConnectionKind | "none";

export type SignInState =
	| { state: "none" }
	| { state: "waiting" }
	| { state: "failed"; provider: Provider; error: string };

export interface SessionStatus {
	session: BridgeSession;
	game: GameLink;
	modelWaits: readonly ModelWait[];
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

export interface SessionState {
	session: BridgeSession;
	game: GameLink;
	modelWaits: readonly ModelWait[];
	connection: Connection;
	mcpServer: McpServerState;
	phase: RunPhase;
	turn: number | undefined;
	signIn: SignInState;
	checking: boolean;
	applied: AppliedSetup | undefined;
}

export interface StatusSources {
	limits: Pick<SessionLimits, "status" | "reached">;
	logger: { level: LogLevel };
}

export interface SessionStore {
	get: () => Readonly<SessionState>;
	status: (patch?: Partial<SessionState>) => SessionStatus;
	set: (patch: Partial<SessionState>) => void;
	refresh: () => void;
	batch: (run: () => void) => void;
	listen: (listener: (status: SessionStatus) => void) => () => void;
}

function setupState({ checking, applied }: SessionState): SetupState {
	if (checking) {
		return "checking";
	}

	return applied === undefined ? "none" : "applied";
}

function modelOf(applied: AppliedSetup | undefined): SessionStatus["model"] {
	if (applied === undefined || applied.mode === "end-turn-only") {
		return undefined;
	}

	const { provider, id, effort, price } = applied.model;

	return { provider, id, effort, priced: hasPrice(price) };
}

function statusOf(state: SessionState, { limits, logger }: StatusSources): SessionStatus {
	const { session, game, modelWaits, connection, mcpServer, phase, turn, signIn, applied } = state;
	const setup = setupState(state);

	return {
		session,
		game,
		modelWaits,
		connection,
		mcpServer,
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
	const listeners = new Set<(status: SessionStatus) => void>();

	const status = (patch: Partial<SessionState> = {}): SessionStatus => statusOf({ ...state, ...patch }, sources);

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

	const listen = (listener: (status: SessionStatus) => void): (() => void) => {
		listeners.add(listener);

		return () => listeners.delete(listener);
	};

	return { get: () => state, status, set, refresh, batch, listen };
}
