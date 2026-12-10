// Tests for control/model-lists.ts: lists read and kept, with a fake provider
// that counts its list calls, a plan login that records its sign-in, and a
// clock the test moves.

import { describe, expect, test } from "vitest";
import { modelLists } from "../../src/control/model-lists.js";
import type { ListResult } from "../../src/model/list-models.js";
import type { FactsResult } from "../../src/model/model-facts.js";
import type { CallModeSupport, ProviderDef, SignInChoice } from "../../src/model/providers/provider.js";
import type { ListedFor, ModelList } from "../../src/model/setup.js";
import { configWithKeys } from "../model/fake-providers.js";

const MODELS: ListResult = { ok: true, models: [{ id: "model-a", name: "model-a", efforts: ["provider-default"] }] };
const API_KEY: ListedFor = { mode: "api-key", provider: "openai" };
const SDK: ListedFor = { mode: "agent-sdk", provider: "openai" };
const MINUTE_MS = 60 * 1000;

// The list calls, the sign-ins told, and the warnings logged, in order.
interface Fake {
	calls: string[];
	logged: string[];
	read: ModelList;
	forget: () => void;
	wait: (ms: number) => void;
}

// openai with an API key mode and an Agent SDK mode that has a plan login,
// both ready, each list answering with the next result and repeating the last.
function fake(results: ListResult[] = [MODELS], facts: FactsResult = { ok: true, facts: {} }): Fake {
	const calls: string[] = [];
	const logged: string[] = [];
	let time = Date.parse("2026-12-10T12:00:00Z");
	const mode = (extra: Partial<CallModeSupport> = {}): CallModeSupport => ({
		ready: () => ({ ok: true }),
		model: () => ({ ok: false, error: "unused" }),
		listModels: () => {
			calls.push("list");

			return Promise.resolve(results.length > 1 ? results.shift() as ListResult : results[0]);
		},
		runner: () => ({ ok: false, error: "unused" }),
		...extra,
	});

	const use = (choice: SignInChoice): void => {
		calls.push(`sign-in ${choice}`);
	};

	const providers: ProviderDef[] = [{ name: "openai", modes: { "api-key": mode(), "agent-sdk": mode({ planLogin: { label: "Plan", check: () => Promise.resolve({ ok: true }), use } }) } }];
	const lists = modelLists({ config: configWithKeys({}), providers, facts: () => Promise.resolve(facts), logger: { warn: (_event, text) => logged.push(text) }, now: () => new Date(time) });

	return { calls, logged, read: lists.read, forget: lists.forget, wait: (ms) => {
		time += ms;
	} };
}

describe("modelLists", () => {
	test("keeps a list that loaded, so a second read fetches nothing", async () => {
		const lists = fake();
		const first = await lists.read(API_KEY);

		expect(await lists.read(API_KEY)).toBe(first);
		expect(lists.calls).toEqual(["list"]);
	});

	test("fetches again once a list is five minutes old", async () => {
		const lists = fake();

		await lists.read(API_KEY);
		lists.wait(5 * MINUTE_MS - 1);
		await lists.read(API_KEY);
		lists.wait(1);
		await lists.read(API_KEY);

		expect(lists.calls).toEqual(["list", "list"]);
	});

	test("keeps no list that failed", async () => {
		const lists = fake([{ ok: false, error: "offline" }, MODELS]);

		expect(await lists.read(API_KEY)).toEqual({ ok: false, error: "offline", warnings: [] });
		expect(await lists.read(API_KEY)).toMatchObject({ ok: true });
		await lists.read(API_KEY);

		expect(lists.calls).toEqual(["list", "list"]);
	});

	test("drops a kept list that fails on its next fetch", async () => {
		const lists = fake([MODELS, { ok: false, error: "offline" }, MODELS]);

		await lists.read(API_KEY);
		lists.wait(5 * MINUTE_MS);
		await lists.read(API_KEY);
		await lists.read(API_KEY);

		expect(lists.calls).toEqual(["list", "list", "list"]);
	});

	test("logs a fetch's warnings once, and gives them again from a kept list", async () => {
		const lists = fake([MODELS], { ok: false, error: "OpenRouter is down" });
		const warning = "OpenRouter is down, so the list holds every model openai has, with no prices";

		expect((await lists.read(API_KEY)).warnings).toEqual([warning]);
		expect((await lists.read(API_KEY)).warnings).toEqual([warning]);
		expect(lists.logged).toEqual([warning]);
	});

	test("keeps a list for each run mode and sign-in", async () => {
		const lists = fake();

		await lists.read(API_KEY);
		await lists.read(SDK);
		await lists.read({ ...SDK, signIn: "api-key" });
		await lists.read({ ...SDK, signIn: "plan" });

		expect(lists.calls.filter((call) => call === "list")).toHaveLength(3);
	});

	test("tells the plan login the sign-in on each read, the plan when none is named", async () => {
		const lists = fake();

		await lists.read({ ...SDK, signIn: "api-key" });
		await lists.read(SDK);
		await lists.read({ ...SDK, signIn: "api-key" });

		expect(lists.calls).toEqual(["sign-in api-key", "list", "sign-in plan", "list", "sign-in api-key"]);
	});

	test("fetches again after forget", async () => {
		const lists = fake();

		await lists.read(API_KEY);
		lists.forget();
		await lists.read(API_KEY);

		expect(lists.calls).toEqual(["list", "list"]);
	});
});
