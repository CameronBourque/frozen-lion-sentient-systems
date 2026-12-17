// Tests for control/window/http.ts: each route and check, called through
// node:http, which lets a test set the Host header.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { type IncomingHttpHeaders, type OutgoingHttpHeaders, request, Server } from "node:http";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DEFAULT_LIMITS } from "../../../src/config.js";
import { type ControlCalls, type ControlEvent, type ControlHttp, startControlHttp } from "../../../src/control/window/http.js";
import { type Feed, createFeed } from "../../../src/control/feed.js";
import { sessionLimits } from "../../../src/control/limits.js";
import { actionsFor } from "../../../src/control/actions.js";
import type { RunStatus } from "../../../src/control/runs.js";
import { Logger } from "../../../src/log.js";
import { type Reply, callControl } from "./control-client.js";
import type { ModelOptions, RunModeOption, SignInOption } from "../../../src/model/setup.js";

const TOKEN = "0123456789abcdef0123456789abcdef";
const STATUS: RunStatus = {
	session: "ready",
	game: "connected",
	modelWait: undefined,
	connection: "agent",
	mcpServer: { state: "off" },
	phase: "idle",
	setup: "none",
	signIn: { state: "none" },
	actions: actionsFor({ session: "ready", connection: "agent", phase: "idle", setup: "none", signIn: { state: "none" } }),
	model: undefined,
	mode: undefined,
	turn: undefined,
	limits: {
		values: { turnsPerSession: -1, tokensPerTurn: -1, tokensPerSession: -1, costPerTurn: -1, costPerSession: -1 },
		counted: { turnsPerSession: 0, tokensPerSession: 0, costPerSession: 0 },
		overrides: [],
	},
	logLevel: "decisions",
};

const SETUP_OPTIONS: RunModeOption[] = [{ mode: "api-key", label: "API key", providers: [{ name: "openai", ready: { ok: true } }] }];
const SIGN_IN_OPTIONS: SignInOption[] = [{ choice: "plan", label: "Claude plan", ready: { ok: true } }, { choice: "api-key", label: "API key", ready: { ok: false, reason: "No API key for anthropic" } }];
const MODEL_OPTIONS: ModelOptions = { ok: false, error: "No API key for openai", warnings: [] };
const CHOICE = { mode: "api-key", provider: "openai", id: "model-a", effort: "low" } as const;

type FakeControl = ControlCalls & { statusListeners: Set<(status: RunStatus) => void> };

// Each call is a spy, and the limits are real, so a refused value gets the
// control layer's own message. The option reads answer with the options above,
// and a setup applies. A sign-in to google is refused, as google has no plan,
// and one to another provider waits for good. statusListeners holds the
// onStatus listeners.
function fakeControl(): FakeControl {
	const limits = sessionLimits(DEFAULT_LIMITS);
	const statusListeners = new Set<(status: RunStatus) => void>();
	let signingIn = false;

	return {
		statusListeners,
		status: vi.fn(() => signingIn ? { ...STATUS, signIn: { state: "waiting" as const } } : STATUS),
		onStatus: (listener) => {
			statusListeners.add(listener);

			return () => statusListeners.delete(listener);
		},
		start: vi.fn(() => Promise.resolve()),
		stop: vi.fn(() => Promise.resolve()),
		pause: vi.fn(),
		resume: vi.fn(),
		quit: vi.fn(() => Promise.resolve()),
		setLimits: vi.fn(limits.setLimits),
		useConfigValue: vi.fn(),
		setupOptions: vi.fn(() => SETUP_OPTIONS),
		apiKey: vi.fn(() => "sk-test"),
		keepSignIn: vi.fn(() => true),
		savedSetup: vi.fn(() => CHOICE),
		signInOptions: vi.fn(() => Promise.resolve(SIGN_IN_OPTIONS)),
		modelOptions: vi.fn(() => Promise.resolve(MODEL_OPTIONS)),
		applySetup: vi.fn(() => Promise.resolve({ ok: true as const })),
		connect: vi.fn(() => ({ ok: true as const })),
		toMainMenu: vi.fn(() => ({ ok: true as const })),
		setKeepSignIn: vi.fn(),
		signIn: vi.fn<ControlCalls["signIn"]>((provider) => {
			if (provider === "google") {
				return Promise.resolve({ ok: false, errors: ["google has no plan to sign in to"] });
			}

			signingIn = true;

			return new Promise(() => undefined);
		}),
		setApiKey: vi.fn((_provider, key: string) => key === "" ? { ok: false as const, errors: ["The API key for openai is empty"] } : { ok: true as const }),
	};
}

beforeEach(() => {
	vi.spyOn(console, "log").mockImplementation(() => {});
	vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe("startControlHttp", () => {
	let http: ControlHttp | undefined;
	let port: number;
	let control: FakeControl;
	let logger: Logger;
	let feed: Feed;

	beforeEach(async () => {
		control = fakeControl();
		logger = new Logger("debug");
		feed = createFeed(logger);
		http = await startControlHttp(control, logger, feed, TOKEN);
		port = Number(http?.ready.split(" ")[1]);
	});

	afterEach(async () => {
		await http?.close();
	});

	const call = (method: string, path: string, changes: OutgoingHttpHeaders = {}, body = ""): Promise<Reply> => callControl(port, TOKEN, method, path, changes, body);

	test("names its port and token in the ready line, and logs the port only", () => {
		expect(http?.ready).toMatch(new RegExp(`^READY \\d+ ${TOKEN}$`));
		expect(console.log).toHaveBeenCalledWith(expect.stringContaining(`port ${port}`));
		expect(console.log).not.toHaveBeenCalledWith(expect.stringContaining(TOKEN));
	});

	test("answers GET /status with the status", async () => {
		const reply = await call("GET", "/status");

		expect(reply.status).toBe(200);
		expect(reply.headers["content-type"]).toBe("application/json");
		expect(JSON.parse(reply.body)).toEqual(STATUS);
	});

	test.each([
		["no token", { authorization: undefined }],
		["a wrong token", { authorization: `Bearer ${"f".repeat(32)}` }],
		["a token of another length", { authorization: "Bearer short" }],
		["the token with no Bearer", { authorization: TOKEN }],
	])("refuses %s with 401", async (_case, changes) => {
		expect((await call("GET", "/status", changes)).status).toBe(401);
	});

	test.each([
		["another machine's name", "evil.example"],
		["localhost", "localhost:PORT"],
		["another port", "127.0.0.1:1"],
	])("refuses a Host of %s with 403", async (_case, host) => {
		expect((await call("GET", "/status", { host: host.replace("PORT", String(port)) })).status).toBe(403);
	});

	test("refuses an Origin from another site with 403, and no CORS headers", async () => {
		const reply = await call("GET", "/status", { origin: "https://evil.example" });

		expect(reply.status).toBe(403);
		expect(reply.headers["access-control-allow-origin"]).toBeUndefined();
	});

	test.each(["http://tauri.localhost", "tauri://localhost"])("allows the Tauri origin %s", async (origin) => {
		const reply = await call("GET", "/status", { origin });

		expect(reply.status).toBe(200);
		expect(reply.headers["access-control-allow-origin"]).toBe(origin);
		expect(reply.headers.vary).toBe("Origin");
	});

	test("answers a preflight from the window with no token", async () => {
		const reply = await call("OPTIONS", "/status", { origin: "http://tauri.localhost", authorization: undefined });

		expect(reply.status).toBe(204);
		expect(reply.headers["access-control-allow-headers"]).toBe("Authorization, Content-Type");
		expect(reply.headers["access-control-allow-methods"]).toBe("GET, POST");
	});

	const post = (path: string, body?: unknown): Promise<Reply> => call("POST", path, {}, body === undefined ? "" : JSON.stringify(body));

	test.each([
		["/start", undefined, "start", []],
		["/start", {}, "start", []],
		["/stop", undefined, "stop", ["The window stopped the run"]],
		["/pause", undefined, "pause", []],
		["/resume", undefined, "resume", []],
		["/limits", { tokensPerTurn: 1000, costPerSession: 2.5 }, "setLimits", [{ tokensPerTurn: 1000, costPerSession: 2.5 }, { save: false }]],
		["/limits", { turnsPerSession: 3 }, "setLimits", [{ turnsPerSession: 3 }, { save: false }]],
		["/limits", { costPerSession: 5, save: true }, "setLimits", [{ costPerSession: 5 }, { save: true }]],
		["/use-config-value", { name: "costPerSession" }, "useConfigValue", ["costPerSession"]],
		["/use-config-value", { name: "turnsPerSession" }, "useConfigValue", ["turnsPerSession"]],
		["/api-key", { provider: "openai", key: "sk-test" }, "setApiKey", ["openai", "sk-test"]],
		["/connection", { kind: "mcp" }, "connect", ["mcp", { save: true }]],
		["/connection", { kind: "agent" }, "connect", ["agent", { save: true }]],
		["/main-menu", undefined, "toMainMenu", []],
		["/keep-sign-in", { keep: false }, "setKeepSignIn", [false]],
	] as const)("calls the control layer for POST %s with %j, and replies with the status", async (path, body, name, args) => {
		const reply = await post(path, body);

		expect(reply.status).toBe(200);
		expect(JSON.parse(reply.body)).toEqual(STATUS);
		expect(control[name]).toHaveBeenCalledWith(...args);
	});

	test.each([
		["/setup-options", "setupOptions", [], SETUP_OPTIONS],
		["/api-key?provider=openai", "apiKey", ["openai"], { key: "sk-test" }],
		["/keep-sign-in", "keepSignIn", [], { keep: true }],
		["/saved-setup", "savedSetup", [], CHOICE],
		["/sign-in-options?mode=agent-sdk&provider=anthropic", "signInOptions", [{ mode: "agent-sdk", provider: "anthropic" }], SIGN_IN_OPTIONS],
		["/models?mode=api-key&provider=openai", "modelOptions", [{ mode: "api-key", provider: "openai" }], MODEL_OPTIONS],
		["/models?mode=agent-sdk&provider=anthropic&signIn=plan", "modelOptions", [{ mode: "agent-sdk", provider: "anthropic", signIn: "plan" }], MODEL_OPTIONS],
	] as const)("answers GET %s with the control layer's %s", async (path, name, args, value) => {
		const reply = await call("GET", path);

		expect(reply.status).toBe(200);
		expect(JSON.parse(reply.body)).toEqual(value);
		expect(control[name]).toHaveBeenCalledWith(...args);
	});

	test.each([
		["/sign-in-options?mode=api-key", /^provider: /],
		["/models?mode=api-key&provider=openai&signIn=browser", /^signIn: /],
		["/models?mode=api-key&provider=openai&effort=low", /^effort: Unknown field$/],
		["/setup-options?mode=api-key", /^mode: Unknown field$/],
		["/api-key", /^provider: /],
		["/records?list=journal&file=a.log&offset=0&count=1", /^list: /],
		["/records?list=logs&file=a.log&offset=-1&count=1", /^offset: /],
		["/records?list=logs&file=a.log&offset=0&count=501", /^count: /],
	])("refuses a query of the wrong shape at GET %s", async (route, message) => {
		const reply = await call("GET", route);

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: [expect.stringMatching(message) as unknown] });
		expect(control.modelOptions).not.toHaveBeenCalled();
	});

	describe("GET /records", () => {
		let folder: string;

		beforeEach(() => {
			folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
		});

		afterEach(() => {
			logger.closeFile();
			fs.rmSync(folder, { recursive: true, force: true });
		});

		test("answers with the records of a list before a cursor, and whether older ones are left", async () => {
			logger.openFile(path.join(folder, "game.log"));
			["One", "Two", "Three"].forEach((msg) => logger.info("line", msg));

			const { file, offset } = feed.lists().logs.at(-1)!.cursor!;
			const reply = await call("GET", `/records?list=logs&file=${file}&offset=${offset}&count=1`);

			expect(reply.status).toBe(200);
			expect(JSON.parse(reply.body)).toEqual({ entries: [{ record: expect.objectContaining({ msg: "Two" }) as unknown, cursor: { file: "game.log", offset: expect.any(Number) as number } }], more: true });
		});

		test("refuses a cursor in a file that doesn't hold the current game's records", async () => {
			const reply = await call("GET", "/records?list=logs&file=other.log&offset=0&count=1");

			expect(reply.status).toBe(400);
			expect(JSON.parse(reply.body)).toEqual({ errors: ["The log file other.log doesn't hold the current game's records"] });
		});
	});

	// save is false when the body leaves it out.
	test.each([
		{ ...CHOICE, save: true },
		CHOICE,
		{ ...CHOICE, mode: "agent-sdk", provider: "anthropic", signIn: "api-key", save: false },
	])("applies the setup at POST /setup with %j once it is checked", async (body) => {
		const { save = false, ...choice } = body as typeof body & { save?: boolean };
		const reply = await post("/setup", body);

		expect(reply.status).toBe(200);
		expect(JSON.parse(reply.body)).toEqual(STATUS);
		expect(control.applySetup).toHaveBeenCalledWith(choice, { save });
	});

	test("refuses a setup the control layer refuses, with the field each error is about", async () => {
		vi.mocked(control.applySetup).mockResolvedValueOnce({ ok: false, errors: ["No API key for openai"], problems: { provider: "No API key for openai" } });

		const reply = await post("/setup", CHOICE);

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: ["No API key for openai"], problems: { provider: "No API key for openai" } });
	});

	test("answers a call that throws with 500, logs it, and keeps serving", async () => {
		vi.mocked(control.applySetup).mockRejectedValueOnce(new Error("lost"));

		const reply = await post("/setup", CHOICE);

		expect(reply.status).toBe(500);
		expect(JSON.parse(reply.body)).toEqual({ errors: ["Error: lost"] });
		expect(console.error).toHaveBeenCalledWith(expect.stringContaining("The control API couldn't answer POST /setup: Error: lost"));
		expect((await call("GET", "/status")).status).toBe(200);
	});

	test("replies to a sign-in once it waits, without waiting for the browser, and sets no keep answer", async () => {
		const reply = await post("/sign-in", { provider: "openai" });

		expect(reply.status).toBe(200);
		expect(JSON.parse(reply.body)).toEqual({ ...STATUS, signIn: { state: "waiting" } });
		expect(control.signIn).toHaveBeenCalledWith("openai");
		expect(control.setKeepSignIn).not.toHaveBeenCalled();
	});

	test("refuses a connection the control layer refuses, with its reason", async () => {
		vi.mocked(control.connect).mockReturnValueOnce({ ok: false, errors: ["A run plays"] });

		const reply = await post("/connection", { kind: "mcp" });

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: ["A run plays"] });
	});

	test("quits once the reply has gone out", async () => {
		const reply = await post("/quit");

		expect(reply.status).toBe(200);
		expect(control.quit).toHaveBeenCalledWith("The window quit the bridge");
	});

	test.each([
		["/limits", { tokensPerTurn: 0 }, /^limits\.tokensPerTurn: /],
		["/limits", { turnsPerSession: 0 }, /^limits\.turnsPerSession: /],
		["/api-key", { provider: "openai", key: "" }, /^The API key for openai is empty$/],
		["/sign-in", { provider: "google" }, /^google has no plan to sign in to$/],
	])("refuses a value the control layer refuses at POST %s, with its message: %j", async (path, body, message) => {
		const reply = await post(path, body);

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: [expect.stringMatching(message) as unknown] });
	});

	test.each([
		["/limits", { tokensPerTurn: "5" }, /^tokensPerTurn: /],
		["/limits", { retriesPerAction: 2 }, /^retriesPerAction: Unknown field$/],
		["/use-config-value", { name: "retriesPerAction" }, /^name: /],
		["/start", { now: true }, /^now: Unknown field$/],
		["/setup", { mode: "api-key", provider: "openai", effort: "low" }, /^id: /],
		["/setup", { ...CHOICE, effort: "extreme" }, /^effort: /],
		["/setup", { ...CHOICE, save: "yes" }, /^save: /],
		["/api-key", { provider: "mistral", key: "sk-test" }, /^provider: /],
		["/api-key", { provider: "openai" }, /^key: /],
		["/limits", { costPerSession: 5, save: "yes" }, /^save: /],
		["/connection", { kind: "none" }, /^kind: /],
		["/sign-in", { provider: "openai", keep: true }, /^keep: Unknown field$/],
		["/keep-sign-in", {}, /^keep: /],
		["/keep-sign-in", { keep: "yes" }, /^keep: /],
	])("refuses a body of the wrong shape at POST %s", async (path, body, message) => {
		const reply = await post(path, body);

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: [expect.stringMatching(message) as unknown] });
		expect(control.setLimits).not.toHaveBeenCalled();
		expect(control.start).not.toHaveBeenCalled();
		expect(control.applySetup).not.toHaveBeenCalled();
	});

	test("refuses a body that isn't JSON", async () => {
		const reply = await call("POST", "/start", {}, "{start");

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: [expect.stringMatching(/^The body isn't JSON: /) as unknown] });
		expect(control.start).not.toHaveBeenCalled();
	});

	test("refuses a body over 16 KB unread", async () => {
		const reply = await post("/limits", { padding: "x".repeat(20_000) });

		expect(reply.status).toBe(413);
		expect(control.setLimits).not.toHaveBeenCalled();
	});

	// Opens GET /events. next waits for the events so far to reach a count, and
	// close disconnects.
	const openEvents = (): Promise<{ headers: IncomingHttpHeaders; events: ControlEvent[]; next: (count: number) => Promise<void>; close: () => void }> => new Promise((opened) => {
		const events: ControlEvent[] = [];
		const waits: (() => void)[] = [];
		let buffer = "";
		const req = request({ host: "127.0.0.1", port, path: "/events", headers: { host: `127.0.0.1:${port}`, authorization: `Bearer ${TOKEN}` } }, (response) => {
			response.setEncoding("utf8");
			response.on("data", (chunk: string) => {
				buffer += chunk;

				const blocks = buffer.split("\n\n");

				buffer = blocks.pop() ?? "";
				blocks.forEach((block) => events.push(JSON.parse(block.replace(/^data: /, "")) as ControlEvent));
				waits.splice(0).forEach((wake) => wake());
			});
			opened({
				headers: response.headers,
				events,
				next: async (count) => {
					while (events.length < count) {
						await new Promise<void>((wake) => waits.push(wake));
					}
				},
				close: () => req.destroy(),
			});
		});

		req.end();
	});

	// A feed entry of a record with no log file, so no cursor, which JSON
	// leaves out.
	const entry = (event: string): unknown => ({ record: expect.objectContaining({ event }) as unknown });

	test("streams the status now, the feed's lists, then each status change and log record", async () => {
		const stream = await openEvents();
		const running = { ...STATUS, phase: "running" as const };

		await stream.next(2);
		control.statusListeners.forEach((listener) => listener(running));
		logger.info("test_event", "Something happened", { count: 2 });
		await stream.next(4);

		expect(stream.headers["content-type"]).toBe("text/event-stream");
		expect(stream.events).toEqual([
			{ type: "status", status: STATUS },
			{ type: "feed", actions: [], notes: [], logs: [entry("control_started")] },
			{ type: "status", status: running },
			{ type: "log", record: expect.objectContaining({ level: "info", event: "test_event", msg: "Something happened", count: 2 }) as unknown },
		]);
		stream.close();
	});

	test("streams log records only at the log level or quieter", async () => {
		const stream = await openEvents();

		logger.level = "info";
		logger.debug("hidden", "Not streamed");
		logger.warn("shown", "Streamed");
		await stream.next(3);

		expect(stream.events.map((event) => event.type === "log" ? event.record.event : event.type)).toEqual(["status", "feed", "shown"]);
		stream.close();
	});

	test("sends the records from before the client connected in the feed's lists", async () => {
		logger.info("earlier", "Before the window opened");
		logger.decision("action", "end_turn: done");

		const stream = await openEvents();

		await stream.next(2);

		expect(stream.events[1]).toEqual({
			type: "feed",
			actions: [entry("action")],
			notes: [],
			logs: [entry("control_started"), entry("earlier")],
		});
		stream.close();
	});

	test("sends empty lists when a game loads", async () => {
		logger.info("earlier", "Before the load");

		const stream = await openEvents();

		await stream.next(2);
		feed.startGame();
		await stream.next(3);

		expect(stream.events[2]).toEqual({ type: "feed", actions: [], notes: [], logs: [] });
		stream.close();
	});

	test("stops sending to a client that disconnects", async () => {
		const stream = await openEvents();
		const stopped = vi.spyOn(control.statusListeners, "delete");

		await stream.next(2);
		expect(control.statusListeners.size).toBe(1);

		stream.close();
		await vi.waitFor(() => expect(stopped).toHaveBeenCalled());
		expect(control.statusListeners.size).toBe(0);
		// Nothing writes to the closed stream.
		logger.info("after", "After the client left");
	});

	test.each([["GET", "/other"], ["GET", "/start"], ["POST", "/status"], ["POST", "/turns"]])("answers %s %s with 404", async (method, path) => {
		expect((await call(method, path)).status).toBe(404);
	});
});

test("makes a token of 32 hex characters on each start", async () => {
	const logger = new Logger("debug");
	const first = await startControlHttp(fakeControl(), logger, createFeed(logger));
	const second = await startControlHttp(fakeControl(), logger, createFeed(logger));

	expect(first?.ready).toMatch(/^READY \d+ [0-9a-f]{32}$/);
	expect(first?.ready.split(" ")[2]).not.toBe(second?.ready.split(" ")[2]);

	await first?.close();
	await second?.close();
});

test("logs the error and returns undefined when the server can't start", async () => {
	vi.spyOn(Server.prototype, "listen").mockImplementation(function (this: Server) {
		this.emit("error", new Error("no sockets"));

		return this;
	});

	const logger = new Logger("debug");

	expect(await startControlHttp(fakeControl(), logger, createFeed(logger), TOKEN)).toBeUndefined();
	expect(console.error).toHaveBeenCalledWith(expect.stringContaining("Can't serve the control API for the bridge window: no sockets"));
});
