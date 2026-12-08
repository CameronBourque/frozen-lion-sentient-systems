// Tests for control/http.ts: each route and check, called through node:http,
// which lets a test set the Host header.

import { type IncomingHttpHeaders, type OutgoingHttpHeaders, request, Server } from "node:http";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type ControlHttp, startControlHttp } from "../../src/control/http.js";
import type { RunStatus } from "../../src/control/runs.js";
import { Logger } from "../../src/log.js";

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

const control = { status: (): RunStatus => STATUS };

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

	beforeEach(async () => {
		http = await startControlHttp(control, new Logger("debug"), TOKEN);
		port = Number(http?.ready.split(" ")[1]);
	});

	afterEach(async () => {
		await http?.close();
	});

	// Sends a request with the right Host and token, and the given changes. A
	// header changed to undefined is left out.
	const call = (method: string, path: string, changes: OutgoingHttpHeaders = {}): Promise<Reply> => {
		const all = { host: `127.0.0.1:${port}`, authorization: `Bearer ${TOKEN}`, ...changes };
		const headers = Object.fromEntries(Object.entries(all).filter(([, value]) => value !== undefined));

		return new Promise((done) => {
			request({ host: "127.0.0.1", port, method, path, headers }, (response) => {
				let body = "";

				response.on("data", (chunk: Buffer) => body += chunk.toString());
				response.on("end", () => done({ status: response.statusCode, headers: response.headers, body }));
			}).end();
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

	test.each([["GET", "/other"], ["POST", "/status"]])("answers %s %s with 404", async (method, path) => {
		expect((await call(method, path)).status).toBe(404);
	});
});

test("makes a token of 32 hex characters on each start", async () => {
	const first = await startControlHttp(control, new Logger("debug"));
	const second = await startControlHttp(control, new Logger("debug"));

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

	expect(await startControlHttp(control, new Logger("debug"), TOKEN)).toBeUndefined();
	expect(console.error).toHaveBeenCalledWith(expect.stringContaining("Can't serve the control API for the bridge window: no sockets"));
});
