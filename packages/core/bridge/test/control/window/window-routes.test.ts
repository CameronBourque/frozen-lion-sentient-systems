// Tests the window's setup over HTTP from end to end: the control API of a
// real control layer, with the real key check, a fake model list, and a config
// file in a temporary folder.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createFeed } from "../../../src/control/feed.js";
import { type ControlContext, createControl } from "../../../src/control/runs.js";
import { type ControlHttp, startControlHttp } from "../../../src/control/window/http.js";
import { Logger } from "../../../src/log.js";
import { configWithKeys, providersListing } from "../../model/fake-providers.js";
import { startGame } from "../../tuner/fake-game.js";
import { callControl } from "./control-client.js";

const TOKEN = "0123456789abcdef0123456789abcdef";
const KEY = "sk-test-0123456789";
const CHOICE = { mode: "api-key", provider: "openai", id: "model-a", effort: "low" };
const CONFIG_FILE = [
	"providers:",
	"  openai:",
	"    # From the provider's site.",
	"    apiKey: \"\"",
	"limits:",
	"  # In US dollars.",
	"  costPerSession: -1",
	"",
].join("\n");

let root: string;
let http: ControlHttp | undefined;

beforeEach(() => {
	root = fs.mkdtempSync(path.join(os.tmpdir(), "window-routes-"));
	vi.spyOn(console, "log").mockImplementation(() => {});
	vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
	await http?.close();
	vi.restoreAllMocks();
	fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
});

// Serves a control layer whose OpenAI has no key and lists model-a with its
// efforts, so it keeps model-a with no OpenRouter facts. The MCP server is a
// fake, and the window chooses the connection.
async function serveWindow(): Promise<{ file: string; call: (method: string, route: string, body?: unknown) => Promise<{ status: number | undefined; json: unknown }> }> {
	const { client } = await startGame();
	const file = path.join(root, "sentient-systems.yaml");

	fs.writeFileSync(file, CONFIG_FILE);

	const context: ControlContext = {
		started: { config: configWithKeys({}), path: file, endTurnOnly: false },
		client,
		logger: new Logger("error"),
		knowledge: new Map(),
		memory: (playerID) => path.join(root, `player-${playerID}`),
		providers: providersListing(() => Promise.resolve({ ok: true, models: [{ id: "model-a", name: "model-a", efforts: ["provider-default", "low"] }] })),
		facts: () => Promise.resolve({ ok: true, facts: {} }),
		exit: () => undefined,
		exitAfterStop: false,
		now: () => new Date("2026-12-10T12:00:00Z"),
		connection: "none",
		startMcp: () => Promise.resolve({ ok: true, http: { url: "http://127.0.0.1:3000/mcp", close: () => Promise.resolve() } }),
	};
	const control = createControl(context);

	http = await startControlHttp(control, context.logger, createFeed(context.logger), TOKEN);
	control.ready();

	const port = Number(http?.ready.split(" ")[1]);

	const call = async (method: string, route: string, body?: unknown) => {
		const reply = await callControl(port, TOKEN, method, route, {}, body === undefined ? "" : JSON.stringify(body));

		return { status: reply.status, json: JSON.parse(reply.body) as unknown };
	};

	return { file, call };
}

test("sets up an API key model, switches to MCP and back, and saves the key, the model, and a limit with the file's comments", async () => {
	const { file, call } = await serveWindow();

	expect((await call("POST", "/connection", { kind: "agent" })).status).toBe(200);
	expect(await call("GET", "/models?mode=api-key&provider=openai")).toEqual({ status: 200, json: { ok: false, error: expect.stringMatching(/^No API key for openai/) as unknown, warnings: [] } });

	expect((await call("POST", "/api-key", { provider: "openai", key: KEY })).status).toBe(200);
	expect(await call("GET", "/models?mode=api-key&provider=openai")).toMatchObject({ status: 200, json: { ok: true, models: [{ id: "model-a" }] } });
	expect(await call("POST", "/setup", { ...CHOICE, save: true })).toMatchObject({ status: 200, json: { setup: "applied", model: { provider: "openai", id: "model-a", effort: "low" } } });

	expect(await call("POST", "/connection", { kind: "mcp" })).toMatchObject({ status: 200, json: { connection: "mcp" } });
	expect((await call("POST", "/main-menu")).status).toBe(200);
	expect(await call("POST", "/connection", { kind: "agent" })).toMatchObject({ status: 200, json: { connection: "agent", setup: "applied" } });
	expect(await call("POST", "/limits", { costPerSession: 5, save: true })).toMatchObject({ status: 200, json: { limits: { values: { costPerSession: 5 }, overrides: [] } } });

	const saved = fs.readFileSync(file, "utf8");

	expect(saved).toContain(`  openai:\n    # From the provider's site.\n    apiKey: "${KEY}"\n`);
	expect(saved).toContain("limits:\n  # In US dollars.\n  costPerSession: 5\n");
	expect(saved).toContain("model:\n  mode: api-key\n  provider: openai\n  id: model-a\n  effort: low\n");
});

test("applies a setup without save and leaves no key in the config file", async () => {
	const { file, call } = await serveWindow();

	await call("POST", "/connection", { kind: "agent" });
	await call("POST", "/api-key", { provider: "openai", key: KEY });

	expect((await call("POST", "/setup", CHOICE)).json).toMatchObject({ setup: "applied" });
	// Only the window's choice of the connection is saved.
	expect(fs.readFileSync(file, "utf8")).toBe(`${CONFIG_FILE}connection: agent\n`);
});
