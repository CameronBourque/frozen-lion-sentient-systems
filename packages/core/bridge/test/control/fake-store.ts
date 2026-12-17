// Tests: docs/design/core/bridge-window/control/session-store.md

import { DEFAULT_LIMITS, type Limits } from "../../src/config.js";
import { type SessionLimits, sessionLimits } from "../../src/control/limits.js";
import { type SessionState, type SessionStore, sessionStore } from "../../src/control/session-store.js";
import { settingsStore } from "../../src/settings.js";
import { configWithKeys } from "../model/fake-providers.js";

// A ready bridge on the built-in agent, with no run and no setup.
export const READY_AGENT: SessionState = {
	session: "ready",
	game: "connected",
	modelWait: undefined,
	connection: "agent",
	mcpServer: { state: "off" },
	phase: "idle",
	turn: undefined,
	signIn: { state: "none" },
	checking: false,
	applied: undefined,
};

// Saves go to a file that isn't there, so they write nothing and warn no one.
export function fakeLimits(limits: Limits = DEFAULT_LIMITS): SessionLimits {
	return sessionLimits(settingsStore({ ...configWithKeys({}), limits }, "no-such-folder/sentient-systems.yaml", () => undefined));
}

// The limits are the defaults, unless given.
export function fakeStore(state: Partial<SessionState> = {}, limits: SessionLimits = fakeLimits()): SessionStore {
	return sessionStore({ ...READY_AGENT, ...state }, { limits, logger: { level: "info" } });
}
