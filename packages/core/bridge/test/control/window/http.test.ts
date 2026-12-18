// Tests: docs/design/core/bridge-window/control/control-api/README.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { type IncomingHttpHeaders, type OutgoingHttpHeaders, request, Server } from "node:http";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type ControlCalls, type ControlEvent, type ControlHttp, startControlHttp } from "../../../src/control/window/http.js";
import { type Feed, createFeed } from "../../../src/control/feed.js";
import { actionsFor } from "../../../src/control/actions.js";
import type { SessionStatus } from "../../../src/control/session-store.js";
import { Logger } from "../../../src/log.js";
import { type Reply, callControl } from "./control-client.js";
import type { ModelOptions, RunModeOption, SignInOption } from "../../../src/model/setup.js";
import type { ReadName } from "../../../src/control/reads/list.js";
import { fakeCall, fakeRead } from "../fake-call.js";
import { fakeLimits } from "../fake-store.js";

const TOKEN = "0123456789abcdef0123456789abcdef";
const STATUS: SessionStatus = {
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
const READS: Record<ReadName, unknown> = {
	"setup-options": SETUP_OPTIONS,
	"api-key": { key: "sk-test" },
	"keep-sign-in": { keep: true },
	"saved-setup": CHOICE,
	"sign-in-options": SIGN_IN_OPTIONS,
	models: MODEL_OPTIONS,
};

type FakeControl = ControlCalls & { statusListeners: Set<(status: SessionStatus) => void> };

// Real limits; google has no plan; another provider's sign-in never ends.
function fakeControl(): FakeControl {
	const limits = fakeLimits();
	const statusListeners = new Set<(status: SessionStatus) => void>();
	let signingIn = false;

	return {
		statusListeners,
		status: vi.fn(() => signingIn ? { ...STATUS, signIn: { state: "waiting" as const } } : STATUS),
		onStatus: (listener) => {
			statusListeners.add(listener);

			return () => statusListeners.delete(listener);
		},
		read: fakeRead((name) => READS[name]),
		call: fakeCall((name, input) => {
			if (name === "limits") {
				const { save = false, ...changes } = input;

				return limits.setLimits(changes, { save: save === true });
			}

			if (name === "api-key" && input.key === "") {
				return { ok: false, errors: ["The API key for openai is empty"] };
			}

			if (name === "sign-in" && input.provider === "google") {
				return { ok: false, errors: ["google has no plan to sign in to"] };
			}

			if (name === "sign-in") {
				signingIn = true;

				return { ok: true, done: new Promise(() => undefined) };
			}

			return { ok: true, done: Promise.resolve() };
		}),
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
		["/start", undefined, "start", {}],
		["/start", {}, "start", {}],
		["/stop", { reason: "The window stopped the run" }, "stop", { reason: "The window stopped the run" }],
		["/pause", undefined, "pause", {}],
		["/resume", undefined, "resume", {}],
		["/limits", { tokensPerTurn: 1000, costPerSession: 2.5 }, "limits", { tokensPerTurn: 1000, costPerSession: 2.5 }],
		["/limits", { costPerSession: 5, save: true }, "limits", { costPerSession: 5, save: true }],
		["/use-config-value", { name: "costPerSession" }, "use-config-value", { name: "costPerSession" }],
		["/api-key", { provider: "openai", key: "sk-test" }, "api-key", { provider: "openai", key: "sk-test" }],
		["/connect", { kind: "mcp" }, "connect", { kind: "mcp" }],
		["/main-menu", undefined, "main-menu", {}],
		["/keep-sign-in", { keep: false }, "keep-sign-in", { keep: false }],
	] as const)("calls the command for POST %s with %j, and replies with the status", async (path, body, name, input) => {
		const reply = await post(path, body);

		expect(reply.status).toBe(200);
		expect(JSON.parse(reply.body)).toEqual(STATUS);
		expect(control.call).toHaveBeenCalledWith(name, input);
	});

	test.each([
		["/setup-options", "setup-options", {}],
		["/api-key?provider=openai", "api-key", { provider: "openai" }],
		["/keep-sign-in", "keep-sign-in", {}],
		["/saved-setup", "saved-setup", {}],
		["/sign-in-options?mode=agent-sdk&provider=anthropic", "sign-in-options", { mode: "agent-sdk", provider: "anthropic" }],
		["/models?mode=api-key&provider=openai", "models", { mode: "api-key", provider: "openai" }],
		["/models?mode=agent-sdk&provider=anthropic&signIn=plan", "models", { mode: "agent-sdk", provider: "anthropic", signIn: "plan" }],
	] as const)("answers GET %s with the %s read", async (path, name, input) => {
		const reply = await call("GET", path);

		expect(reply.status).toBe(200);
		expect(JSON.parse(reply.body)).toEqual(READS[name]);
		expect(control.read).toHaveBeenCalledWith(name, input);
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
		expect(control.read).not.toHaveBeenCalled();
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
		const reply = await post("/setup", body);

		expect(reply.status).toBe(200);
		expect(JSON.parse(reply.body)).toEqual(STATUS);
		expect(control.call).toHaveBeenCalledWith("setup", body);
	});

	test("refuses a setup the control layer refuses, with the field each error is about", async () => {
		vi.mocked(control.call).mockResolvedValueOnce({ ok: false, errors: ["No API key for openai"], problems: { provider: "No API key for openai" } });

		const reply = await post("/setup", CHOICE);

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: ["No API key for openai"], problems: { provider: "No API key for openai" } });
	});

	test.each([
		["a call that throws", "POST", "/setup", JSON.stringify(CHOICE), (): void => void vi.mocked(control.call).mockRejectedValueOnce(new Error("lost")), "Error: lost"],
		["a reply that isn't JSON", "GET", "/setup-options", "", (): void => void vi.mocked(control.read).mockResolvedValueOnce({ count: 1n } as never), "TypeError: Do not know how to serialize a BigInt"],
		["a stream whose first status throws", "GET", "/events", "", (): void => void vi.mocked(control.status).mockImplementationOnce(() => {
			throw new Error("no status");
		}), "Error: no status"],
	])("answers %s with 500, logs it, and keeps serving", async (_case, method, path, body, breakIt, error) => {
		breakIt();

		const reply = await call(method, path, {}, body);

		expect(reply.status).toBe(500);
		expect(JSON.parse(reply.body)).toEqual({ errors: [error] });
		expect(console.error).toHaveBeenCalledWith(expect.stringContaining(`The control API couldn't answer ${method} ${path}: ${error}`));
		expect((await call("GET", "/status")).status).toBe(200);
	});

	test("replies to a sign-in once it waits, without waiting for the browser, and sets no keep answer", async () => {
		const reply = await post("/sign-in", { provider: "openai" });

		expect(reply.status).toBe(200);
		expect(JSON.parse(reply.body)).toEqual({ ...STATUS, signIn: { state: "waiting" } });
		expect(control.call).toHaveBeenCalledWith("sign-in", { provider: "openai" });
		expect(control.call).not.toHaveBeenCalledWith("keep-sign-in", expect.anything());
	});

	test("refuses a connection the control layer refuses, with its reason", async () => {
		vi.mocked(control.call).mockResolvedValueOnce({ ok: false, errors: ["A run plays"] });

		const reply = await post("/connect", { kind: "mcp" });

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: ["A run plays"] });
	});

	test("serves no quit, since the window quits through the app", async () => {
		expect((await post("/quit", { reason: "Quit was clicked" })).status).toBe(404);
		expect(control.call).not.toHaveBeenCalled();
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
		["/connect", { kind: "none" }, /^kind: /],
		["/stop", {}, /^reason: /],
		["/sign-in", { provider: "openai", keep: true }, /^keep: Unknown field$/],
		["/keep-sign-in", {}, /^keep: /],
		["/keep-sign-in", { keep: "yes" }, /^keep: /],
	])("refuses a body of the wrong shape at POST %s", async (path, body, message) => {
		const reply = await post(path, body);

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: [expect.stringMatching(message) as unknown] });
		expect(control.call).not.toHaveBeenCalled();
	});

	test("refuses a body that isn't JSON", async () => {
		const reply = await call("POST", "/start", {}, "{start");

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: [expect.stringMatching(/^The body isn't JSON: /) as unknown] });
		expect(control.call).not.toHaveBeenCalled();
	});

	test("refuses a body over 16 KB unread", async () => {
		const reply = await post("/limits", { padding: "x".repeat(20_000) });

		expect(reply.status).toBe(413);
		expect(control.call).not.toHaveBeenCalled();
	});

	// next waits for the events so far to reach a count.
	const openEvents = (): Promise<{ headers: IncomingHttpHeaders; events: ControlEvent[]; next: (count: number) => Promise<void>; closed: Promise<void>; close: () => void }> => new Promise((opened) => {
		const events: ControlEvent[] = [];
		const waits: (() => void)[] = [];
		let buffer = "";
		const req = request({ host: "127.0.0.1", port, path: "/events", headers: { host: `127.0.0.1:${port}`, authorization: `Bearer ${TOKEN}` } }, (response) => {
			response.setEncoding("utf8");
			// A stream the bridge cuts off ends in an "aborted" error.
			response.on("error", () => undefined);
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
				closed: new Promise((done) => response.once("close", () => done())),
				close: () => req.destroy(),
			});
		});

		req.end();
	});

	// A record in no log file has no cursor, which JSON leaves out.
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

	test("closes a stream whose later event can't be sent, logs it, and keeps serving", async () => {
		const stream = await openEvents();

		await stream.next(2);
		control.statusListeners.forEach((listener) => listener({ ...STATUS, turn: 1n } as unknown as SessionStatus));
		await stream.closed;

		expect(console.error).toHaveBeenCalledWith(expect.stringContaining("The control API couldn't answer GET /events: TypeError: Do not know how to serialize a BigInt"));
		await vi.waitFor(() => expect(control.statusListeners.size).toBe(0));
		expect((await call("GET", "/status")).status).toBe(200);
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
