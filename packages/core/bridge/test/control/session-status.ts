// Tests: docs/design/core/bridge-window/control/status-summary.md

import { actionsFor } from "../../src/control/actions.js";
import type { LimitsStatus } from "../../src/control/limits.js";
import type { SessionStatus } from "../../src/control/session-store.js";

const NO_LIMITS = { turnsPerSession: -1, tokensPerTurn: -1, tokensPerSession: -1, costPerTurn: -1, costPerSession: -1 };
const NOTHING_COUNTED = { turnsPerSession: 0, tokensPerSession: 0, costPerSession: 0 };

// The limits status with these limits set and these counts, and the rest none.
export function limitsWith(values: Partial<LimitsStatus["values"]>, counted: Partial<LimitsStatus["counted"]> = {}, overrides: LimitsStatus["overrides"] = []): LimitsStatus {
	return { values: { ...NO_LIMITS, ...values }, counted: { ...NOTHING_COUNTED, ...counted }, overrides };
}

// model-a on turn 42, with no limits, nothing spent, and its actions.
export function sessionStatus(changes: Partial<SessionStatus> = {}): SessionStatus {
	const { session = "ready", connection = "agent", phase = "running", setup = "applied", signIn = { state: "none" } } = changes;

	return {
		session,
		game: "connected",
		modelWait: undefined,
		connection,
		mcpServer: { state: "off" },
		phase,
		setup,
		signIn,
		actions: actionsFor({ session, connection, phase, setup, signIn }),
		model: { provider: "openai", id: "model-a", effort: "", priced: true },
		mode: "api-key",
		turn: 42,
		limits: limitsWith({}),
		logLevel: "decisions",
		...changes,
	};
}
