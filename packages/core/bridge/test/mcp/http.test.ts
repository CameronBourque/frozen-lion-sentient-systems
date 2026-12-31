// Tests for mcp/http.ts.

import { createServer as createHttpServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { GameClient } from "../../src/game/client.js";
import { Logger } from "../../src/log.js";
import { type McpHttp, type McpHttpResult, startMcpHttp } from "../../src/mcp/http.js";
import { SERVER_NAME } from "../../src/mcp/server.js";
import type { ToolContext } from "../../src/mcp/context.js";
import { memoryAt } from "../memory/memory-at.js";

const logger = new Logger("debug");
// No test here calls a tool, so the context needs no game.
const context: ToolContext = { client: {} as GameClient, player: () => Promise.resolve({ ok: false, error: "No game" }), memory: memoryAt(() => ""), logger };

beforeEach(() => {
	vi.spyOn(console, "log").mockImplementation(() => {});
	vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe("startMcpHttp", () => {
	let http: McpHttp | undefined;

	beforeEach(async () => {
		const served: McpHttpResult = await startMcpHttp(0, context);

		http = served.ok ? served.http : undefined;
	});

	afterEach(async () => {
		await http?.close();
	});

	test("serves on the loopback address", () => {
		expect(http?.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/);
	});

	test("serves the MCP server to a client, and logs its URL", async () => {
		const client = new Client({ name: "test", version: "1.0.0" });

		await client.connect(new StreamableHTTPClientTransport(new URL(http!.url)));

		expect(client.getServerVersion()).toMatchObject({ name: SERVER_NAME });
		expect(console.log).toHaveBeenCalledWith(expect.stringContaining(http!.url));

		await client.close();
	});

	test("refuses a Host that isn't the local machine", async () => {
		// fetch sets Host from the URL, but node:http lets a test set it.
		const status = await new Promise((done) => {
			request(http!.url, { method: "POST", headers: { host: "evil.example" } }, (response) => {
				response.resume();
				done(response.statusCode);
			}).end();
		});

		expect(status).toBe(403);
	});

	test("refuses an Origin from another site", async () => {
		const response = await fetch(http!.url, { method: "POST", headers: { origin: "https://evil.example" } });

		expect(response.status).toBe(403);
	});

	test("answers any other path with 404", async () => {
		const response = await fetch(http!.url.replace("/mcp", "/other"));

		expect(response.status).toBe(404);
	});
});

test("warns and returns the reason when the port is taken", async () => {
	const taken = createHttpServer();

	await new Promise<void>((done) => taken.listen(0, "127.0.0.1", done));

	const port = (taken.address() as AddressInfo).port;

	await expect(startMcpHttp(port, context)).resolves.toEqual({ ok: false, reason: expect.stringContaining(`Can't serve the MCP tools on port ${port}: `) as string });
	expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(`port ${port}`));

	await new Promise((done) => taken.close(done));
});
