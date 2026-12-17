// Tests: docs/design/core/bridge-window/control/session-store.md

import { describe, expect, test } from "vitest";
import { endTurnOnlyRunner } from "../../src/agents/runners/end-turn-only-runner.js";
import { DEFAULT_LIMITS, type ModelSetting, NO_PRICE } from "../../src/config.js";
import { sessionLimits } from "../../src/control/limits.js";
import type { McpServerState } from "../../src/control/mcp-server.js";
import type { RunStatus } from "../../src/control/runs.js";
import { type SessionState, type SessionStore, sessionStore } from "../../src/control/session-store.js";
import type { AppliedSetup } from "../../src/control/setup.js";

const INITIAL: SessionState = {
	session: "ready",
	game: "connected",
	modelWait: undefined,
	connection: "agent",
	phase: "idle",
	turn: undefined,
	signIn: { state: "none" },
	checking: false,
	applied: undefined,
};

const MODEL: ModelSetting = { mode: "api-key", provider: "openai", id: "model-a", effort: "low", price: NO_PRICE };

function applied(mode: AppliedSetup["mode"], model: ModelSetting = MODEL): AppliedSetup {
	return { model, mode, runner: endTurnOnlyRunner() };
}

// Records each status it sends, with an MCP server whose state the test sets.
function store(initial: Partial<SessionState> = {}): { store: SessionStore; sent: RunStatus[]; server: { now: McpServerState } } {
	const server = { now: { state: "off" } as McpServerState };
	const created = sessionStore({ ...INITIAL, ...initial }, { server: { state: () => server.now }, limits: sessionLimits(DEFAULT_LIMITS), logger: { level: "info" } });
	const sent: RunStatus[] = [];

	created.listen((status) => sent.push(status));

	return { store: created, sent, server };
}

describe("set", () => {
	test("merges the patch and sends the status once", () => {
		const { store: session, sent } = store();

		session.set({ phase: "running", turn: 4 });

		expect(session.get()).toMatchObject({ phase: "running", turn: 4, connection: "agent" });
		expect(sent).toHaveLength(1);
		expect(sent[0]).toMatchObject({ phase: "running", turn: 4, actions: { pause: { acts: true } } });
	});

	test("sends nothing when no field changes", () => {
		const { store: session, sent } = store({ turn: 4 });

		session.set({ turn: 4, modelWait: undefined });

		expect(sent).toEqual([]);
	});
});

describe("status", () => {
	test.each([
		[{}, "none"],
		[{ checking: true }, "checking"],
		[{ applied: applied("api-key") }, "applied"],
		[{ checking: true, applied: applied("api-key") }, "checking"],
	] as const)("with %o, the setup is %s", (state, setup) => {
		expect(store(state).store.status().setup).toBe(setup);
	});

	test("names the applied model and whether it has a price, and no model with end-turn-only", () => {
		const priced = { ...MODEL, price: { ...NO_PRICE, input: 1, output: 2 } };

		expect(store({ applied: applied("api-key", priced) }).store.status()).toMatchObject({ model: { provider: "openai", id: "model-a", effort: "low", priced: true }, mode: "api-key" });
		expect(store({ applied: applied("api-key") }).store.status().model?.priced).toBe(false);
		expect(store({ applied: applied("end-turn-only") }).store.status()).toMatchObject({ model: undefined, mode: "end-turn-only" });
	});

	test("reads the server, the limits, and the log level from their sources", () => {
		expect(store().store.status()).toMatchObject({ mcpServer: { state: "off" }, limits: { counted: { turnsPerSession: 0 } }, logLevel: "info" });
	});

	test("with a patch, shows the status the patch would give, and changes nothing", () => {
		const { store: session, sent } = store({ checking: true, applied: applied("api-key") });

		expect(session.status().actions.setup).toEqual({ acts: false, reason: "A setup is being checked" });
		expect(session.status({ checking: false }).actions.setup).toEqual({ acts: true });
		expect(session.get().checking).toBe(true);
		expect(sent).toEqual([]);
	});
});

describe("refresh", () => {
	test("sends the status for a source that changed", () => {
		const { store: session, sent, server } = store();

		server.now = { state: "starting" };
		session.refresh();

		expect(sent.map(({ mcpServer }) => mcpServer)).toEqual([{ state: "starting" }]);
	});
});

describe("batch", () => {
	test("sends one status for every change inside it", () => {
		const { store: session, sent, server } = store();

		session.batch(() => {
			session.set({ connection: "mcp" });
			server.now = { state: "starting" };
			session.refresh();
		});

		expect(sent).toHaveLength(1);
		expect(sent[0]).toMatchObject({ connection: "mcp", mcpServer: { state: "starting" } });
	});

	test("sends nothing when nothing inside it changes", () => {
		const { store: session, sent } = store();

		session.batch(() => session.set({ connection: "agent" }));
		session.set({ phase: "running" });

		expect(sent).toHaveLength(1);
	});
});

describe("listen", () => {
	test("stops sending once the call it returns runs", () => {
		const { store: session } = store();
		const sent: RunStatus[] = [];

		session.listen((status) => sent.push(status))();
		session.set({ phase: "running" });

		expect(sent).toEqual([]);
	});
});
