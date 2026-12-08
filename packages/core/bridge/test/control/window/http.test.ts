// Tests for control/window/http.ts: each route and check, called through
// node:http, which lets a test set the Host header.

import { type IncomingHttpHeaders, type OutgoingHttpHeaders, request, Server } from "node:http";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DEFAULT_LIMITS } from "../../../src/config.js";
import { type ControlCalls, type ControlHttp, startControlHttp } from "../../../src/control/window/http.js";
import { sessionLimits } from "../../../src/control/limits.js";
import type { RunStatus } from "../../../src/control/runs.js";
import { Logger } from "../../../src/log.js";

const TOKEN = "0123456789abcdef0123456789abcdef";
const STATUS: RunStatus = {
	phase: "setup",
	model: undefined,
	mode: undefined,
	turn: undefined,
	spend: { tokens: 0, cost: 0 },
	limits: { turns: -1, turnsLeft: -1, spending: { tokensPerTurn: -1, tokensPerRun: -1, costPerTurn: -1, costPerRun: -1 }, overrides: [] },
};

interface Reply {
	status: number | undefined;
	headers: IncomingHttpHeaders;
	body: string;
}

// Each call is a spy, and the limits are real, so a refused value gets the
// control layer's own message.
function fakeControl(): ControlCalls {
	const limits = sessionLimits(DEFAULT_LIMITS);

	return {
		status: vi.fn(() => STATUS),
		start: vi.fn(() => Promise.resolve(true)),
		stop: vi.fn(() => Promise.resolve()),
		pause: vi.fn(),
		resume: vi.fn(),
		quit: vi.fn(() => Promise.resolve()),
		setLimits: vi.fn(limits.setLimits),
		setTurns: vi.fn(limits.setTurns),
		useConfigValue: vi.fn(),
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
	let control: ControlCalls;

	beforeEach(async () => {
		control = fakeControl();
		http = await startControlHttp(control, new Logger("debug"), TOKEN);
		port = Number(http?.ready.split(" ")[1]);
	});

	afterEach(async () => {
		await http?.close();
	});

	// Sends a request with the right Host and token, and the given changes and
	// body. A header changed to undefined is left out.
	const call = (method: string, path: string, changes: OutgoingHttpHeaders = {}, body = ""): Promise<Reply> => {
		const all = { host: `127.0.0.1:${port}`, authorization: `Bearer ${TOKEN}`, ...changes };
		const headers = Object.fromEntries(Object.entries(all).filter(([, value]) => value !== undefined));

		return new Promise((done) => {
			request({ host: "127.0.0.1", port, method, path, headers }, (response) => {
				let body = "";

				response.on("data", (chunk: Buffer) => body += chunk.toString());
				response.on("end", () => done({ status: response.statusCode, headers: response.headers, body }));
			}).end(body);
		});
	};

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
		["/limits", { tokensPerTurn: 1000, costPerRun: 2.5 }, "setLimits", [{ tokensPerTurn: 1000, costPerRun: 2.5 }]],
		["/turns", { turns: 3 }, "setTurns", [3]],
		["/use-config-value", { name: "costPerRun" }, "useConfigValue", ["costPerRun"]],
		["/use-config-value", { name: "turns" }, "useConfigValue", ["turns"]],
	] as const)("calls the control layer for POST %s with %j, and replies with the status", async (path, body, name, args) => {
		const reply = await post(path, body);

		expect(reply.status).toBe(200);
		expect(JSON.parse(reply.body)).toEqual(STATUS);
		expect(control[name]).toHaveBeenCalledWith(...args);
	});

	test("quits once the reply has gone out", async () => {
		const reply = await post("/quit");

		expect(reply.status).toBe(200);
		expect(control.quit).toHaveBeenCalledWith("The window quit the bridge");
	});

	test.each([
		["/limits", { tokensPerTurn: 0 }],
		["/turns", { turns: 0 }],
	])("refuses a value the control layer refuses at POST %s, with its message", async (path, body) => {
		const reply = await post(path, body);

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: [expect.stringMatching(/^(limits\.tokensPerTurn|turns): /) as unknown] });
	});

	test.each([
		["/limits", { tokensPerTurn: "5" }, /^tokensPerTurn: /],
		["/limits", { retriesPerAction: 2 }, /^retriesPerAction: Unknown field$/],
		["/turns", {}, /^turns: /],
		["/use-config-value", { name: "retriesPerAction" }, /^name: /],
		["/start", { now: true }, /^now: Unknown field$/],
	])("refuses a body of the wrong shape at POST %s", async (path, body, message) => {
		const reply = await post(path, body);

		expect(reply.status).toBe(400);
		expect(JSON.parse(reply.body)).toEqual({ errors: [expect.stringMatching(message) as unknown] });
		expect(control.setLimits).not.toHaveBeenCalled();
		expect(control.start).not.toHaveBeenCalled();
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

	test.each([["GET", "/other"], ["GET", "/start"], ["POST", "/status"]])("answers %s %s with 404", async (method, path) => {
		expect((await call(method, path)).status).toBe(404);
	});
});

test("makes a token of 32 hex characters on each start", async () => {
	const first = await startControlHttp(fakeControl(), new Logger("debug"));
	const second = await startControlHttp(fakeControl(), new Logger("debug"));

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

	expect(await startControlHttp(fakeControl(), new Logger("debug"), TOKEN)).toBeUndefined();
	expect(console.error).toHaveBeenCalledWith(expect.stringContaining("Can't serve the control API for the bridge window: no sockets"));
});
