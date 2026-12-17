// Tests: docs/design/core/bridge-window/control/session.md#connection

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { endTurnOnlyRunner } from "../../src/agents/runners/end-turn-only-runner.js";
import { connectionCalls } from "../../src/control/connection.js";
import { type StartMcp, mcpServer } from "../../src/control/mcp-server.js";
import type { Connection, SessionStatus, SessionState } from "../../src/control/session-store.js";
import { Logger } from "../../src/log.js";
import { settingsStore } from "../../src/settings.js";
import { configWithKeys } from "../model/fake-providers.js";
import { SERVING, fakeMcp, toolContext } from "./fake-mcp.js";
import { pickedConfig } from "./fake-setup.js";
import { fakeStore } from "./fake-store.js";

let root: string;
let file: string;

beforeEach(() => {
	root = fs.mkdtempSync(path.join(os.tmpdir(), "connection-"));
	file = path.join(root, "sentient-systems.yaml");
});

afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
});

// The calls over a store at this state, with a server that reports to it.
function connecting(state: Partial<SessionState> = {}, startMcp: StartMcp = fakeMcp().startMcp, logger = new Logger("error")) {
	const store = fakeStore(state);
	const server = mcpServer(3000, toolContext(), (mcpServer) => store.set({ mcpServer }), startMcp);
	const config = configWithKeys({});
	const warn = vi.fn();

	return { calls: connectionCalls({ store, server, settings: settingsStore(config, file, warn), logger }), store, config, warn };
}

describe("connect and toMainMenu", () => {
	test("switch the connection, and each switch logs and sends the status once", () => {
		const logger = new Logger("error");
		const info = vi.spyOn(logger, "info");
		const { calls, store } = connecting({ connection: "none" }, fakeMcp().startMcp, logger);
		const connections: Connection[] = [];

		store.listen(({ connection }) => connections.push(connection));

		expect(calls.connect("mcp", { save: false })).toEqual({ ok: true });
		expect(calls.connect("mcp", { save: false })).toEqual({ ok: true });
		expect(calls.connect("agent", { save: false })).toEqual({ ok: true });
		expect(calls.toMainMenu()).toEqual({ ok: true });
		expect(connections).toEqual(["mcp", "agent", "none"]);
		expect(info).toHaveBeenCalledWith("connection", expect.any(String), { connection: "mcp" });
	});

	test("save each choice with save, keeping the file's comments, and the Main menu keeps it", () => {
		const { calls, config } = connecting({ connection: "none" });

		fs.writeFileSync(file, "# Who plays.\nconnection: \"\"\n");
		calls.connect("mcp", { save: true });
		calls.toMainMenu();

		expect(fs.readFileSync(file, "utf8")).toBe("# Who plays.\nconnection: \"mcp\"\n");
		expect(config.connection).toBe("mcp");

		calls.connect("agent", { save: false });

		expect(fs.readFileSync(file, "utf8")).toBe("# Who plays.\nconnection: \"mcp\"\n");
	});

	test("warn when the choice can't be saved, and still switch and keep it for the session", () => {
		const { calls, store, config, warn } = connecting({ connection: "none" });

		fs.writeFileSync(file, "connection: \"\"\n");
		fs.mkdirSync(`${file}.tmp`);

		expect(calls.connect("agent", { save: true })).toEqual({ ok: true });
		expect(store.get().connection).toBe("agent");
		expect(config.connection).toBe("agent");
		expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^Couldn't save connection to .*, so it holds for this session only: /));
	});

	test("keep the applied setup for the next built-in agent", () => {
		const applied = { model: pickedConfig().model, mode: "api-key" as const, runner: endTurnOnlyRunner() };
		const { calls, store } = connecting({ applied });

		calls.toMainMenu();

		expect(store.status()).toMatchObject({ setup: "applied", actions: { start: { acts: false, reason: "No connection is chosen" } } });

		calls.connect("agent", { save: false });

		expect(store.status()).toMatchObject({ setup: "applied", model: { id: "model-a" }, actions: { start: { acts: true } } });
	});

	test.each(["running", "paused"] as const)("refuse a switch while the run is %s, and change nothing", (phase) => {
		const { calls, store } = connecting({ phase });

		expect(calls.connect("mcp", { save: false })).toEqual({ ok: false, errors: ["A run plays"] });
		expect(calls.toMainMenu()).toEqual({ ok: false, errors: ["A run plays"] });
		expect(store.get().connection).toBe("agent");
	});

	test("refuse the Main menu while it is open, and a switch while launching", () => {
		expect(connecting({ connection: "none" }).calls.toMainMenu()).toEqual({ ok: false, errors: ["No connection is chosen"] });
		expect(connecting({ connection: "none", session: "launching" }).calls.connect("agent", { save: false })).toEqual({ ok: false, errors: ["The bridge is starting"] });
	});
});

describe("MCP server", () => {
	test("serves from the start when the launch's connection is MCP, and logs it, saving nothing", async () => {
		const logger = new Logger("error");
		const info = vi.spyOn(logger, "info");
		const { store } = connecting({ connection: "mcp", session: "launching" }, fakeMcp().startMcp, logger);

		await vi.waitFor(() => expect(store.get().mcpServer).toEqual(SERVING));
		expect(info).toHaveBeenCalledWith("connection", expect.any(String), { connection: "mcp" });
		expect(fs.existsSync(file)).toBe(false);
	});

	test("logs nothing at launch with no connection", () => {
		const logger = new Logger("error");
		const info = vi.spyOn(logger, "info");

		connecting({ connection: "none" }, fakeMcp().startMcp, logger);

		expect(info).not.toHaveBeenCalled();
	});

	test("serves while the connection is MCP, and closes when it leaves", async () => {
		const { startMcp, close } = fakeMcp();
		const { calls, store } = connecting({ connection: "none" }, startMcp);
		const states: SessionStatus["mcpServer"][] = [];

		store.listen(({ mcpServer }) => states.push(mcpServer));
		calls.connect("mcp", { save: false });
		await vi.waitFor(() => expect(store.get().mcpServer).toEqual(SERVING));
		calls.connect("agent", { save: false });
		await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());

		expect(states).toEqual([{ state: "starting" }, SERVING, { state: "off" }]);
	});

	test("reports a server that can't start, and starts again from the Main menu", async () => {
		const startMcp = vi.fn<StartMcp>().mockResolvedValueOnce({ ok: false, reason: "Port 3000 is taken" }).mockImplementation(fakeMcp().startMcp);
		const { calls, store } = connecting({ connection: "mcp" }, startMcp);

		await vi.waitFor(() => expect(store.get().mcpServer).toEqual({ state: "failed", reason: "Port 3000 is taken" }));
		calls.toMainMenu();
		calls.connect("mcp", { save: false });
		await vi.waitFor(() => expect(store.get().mcpServer).toEqual(SERVING));
	});
});
