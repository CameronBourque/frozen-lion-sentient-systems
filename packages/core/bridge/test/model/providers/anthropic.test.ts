// Tests for model/providers/anthropic.ts: its model list and its cache
// breakpoints, with a fake fetch, and the flag on the Agent SDK mode.

import { createAnthropic } from "@ai-sdk/anthropic";
import { expect, test } from "vitest";
import { callModel } from "../../../src/model/client.js";
import { anthropic } from "../../../src/model/providers/anthropic.js";
import type { CallModeSupport, ModeSupport } from "../../../src/model/providers/provider.js";
import { type Call, fakeFetch } from "../fake-fetch.js";
import { configWithKeys } from "../fake-providers.js";

const FIRST = "https://api.anthropic.com/v1/models?limit=1000";
const SECOND = "https://api.anthropic.com/v1/models?limit=1000&after_id=claude-b";

test("lists every page, with the key and the API version", async () => {
	const calls: Call[] = [];
	const fetchPage = fakeFetch({
		[FIRST]: { data: [{ id: "claude-a", display_name: "Claude A" }, { id: "claude-b", display_name: "Claude B" }], has_more: true, last_id: "claude-b" },
		[SECOND]: { data: [{ id: "claude-c", display_name: "Claude C" }], has_more: false, last_id: "claude-c" },
	}, calls);
	const mode = anthropic().modes["api-key"] as ModeSupport;

	expect(await mode.listModels(configWithKeys({ anthropic: { apiKey: "key" } }), fetchPage)).toEqual({
		ok: true,
		models: [{ id: "claude-a", name: "Claude A" }, { id: "claude-b", name: "Claude B" }, { id: "claude-c", name: "Claude C" }],
	});
	expect(calls.map(({ url }) => url)).toEqual([FIRST, SECOND]);
	expect(calls[0].headers).toEqual({ "x-api-key": "key", "anthropic-version": "2023-06-01" });
});

test("has no Agent SDK mode while the flag is off, as it ships", () => {
	expect(anthropic().modes["agent-sdk"]).toBeUndefined();
});

test("has the Agent SDK mode with the flag on", () => {
	expect(anthropic(true).modes["agent-sdk"]).toBeDefined();
});

test("the API key mode marks cache breakpoints, which the package sends in the request body", async () => {
	let body: Record<string, unknown> = {};

	const model = createAnthropic({
		apiKey: "test-key",
		fetch: (_input, init) => {
			body = JSON.parse(String(init?.body)) as Record<string, unknown>;

			return Promise.resolve(new Response(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "Stop here" } }), { status: 400 }));
		},
	})("claude-test");

	const { cache } = anthropic().modes["api-key"] as CallModeSupport;

	await callModel({ model, provider: "anthropic", mode: "api-key", effort: "", cache }, { system: "You play Civilization VI.", messages: [{ role: "user", content: "Your turn." }], tools: [] });

	expect(body.cache_control).toEqual({ type: "ephemeral" });
	expect(body.system).toEqual([{ type: "text", text: "You play Civilization VI.", cache_control: { type: "ephemeral" } }]);
});
