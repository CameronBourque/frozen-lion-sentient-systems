// Tests for model/providers/xai.ts: its model list and its prompt cache key,
// with a fake fetch.

import { createXai } from "@ai-sdk/xai";
import { expect, test } from "vitest";
import { callModel } from "../../../src/model/client.js";
import { xai } from "../../../src/model/providers/xai.js";
import type { CallModeSupport, ModeSupport } from "../../../src/model/providers/provider.js";
import { type Call, fakeFetch } from "../fake-fetch.js";
import { configWithKeys } from "../fake-providers.js";

const URL = "https://api.x.ai/v1/language-models";
const CONFIG = configWithKeys({ xai: { apiKey: "key" } });
const mode = xai.modes["api-key"] as ModeSupport;

test("lists the language models, newest first", async () => {
	const calls: Call[] = [];
	const fetchPage = fakeFetch({
		[URL]: {
			models: [
				{ id: "grok-old", created: 1700000000, aliases: [] },
				{ id: "grok-new", created: 1776556800, aliases: ["grok-latest"] },
			],
		},
	}, calls);

	expect(await mode.listModels(CONFIG, fetchPage)).toEqual({
		ok: true,
		models: [{ id: "grok-new", name: "grok-new" }, { id: "grok-old", name: "grok-old" }],
	});
	expect(calls[0].headers).toEqual({ Authorization: "Bearer key" });
});

test("the API key mode sends the cache key as the prompt cache key in the request body", async () => {
	const bodies: Record<string, unknown>[] = [];

	const model = createXai({
		apiKey: "test-key",
		fetch: (_input, init) => {
			bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);

			return Promise.resolve(new Response(JSON.stringify({ error: "Stop here" }), { status: 400 }));
		},
	})("grok-test");
	const { cache } = xai.modes["api-key"] as CallModeSupport;
	const request = { system: "You play Civilization VI.", messages: [{ role: "user" as const, content: "Your turn." }], tools: [] };

	await callModel({ model, provider: "xai", mode: "api-key", effort: "", cache }, { ...request, cacheKey: "player-0" });
	await callModel({ model, provider: "xai", mode: "api-key", effort: "", cache }, request);

	expect(bodies.map((body) => body.prompt_cache_key)).toEqual(["player-0", undefined]);
});
