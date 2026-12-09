// Tests for model/setup.ts, with fake providers whose modes say whether they
// are ready, and a plan login that counts its checks.

import { describe, expect, test } from "vitest";
import type { CallModeSupport, PlanLogin, ProviderDef, Ready } from "../../src/model/providers/provider.js";
import { setupOptions, signInOptions } from "../../src/model/setup.js";
import { configWithKeys } from "./fake-providers.js";

const READY: Ready = { ok: true };

const NO_KEY: Ready = { ok: false, reason: "No API key" };

const NO_PLAN: Ready = { ok: false, reason: "No plan" };

function mode(ready: Ready, extra: Partial<CallModeSupport> = {}): CallModeSupport {
	return {
		ready: () => ready,
		model: () => ({ ok: false, error: "unused" }),
		listModels: () => Promise.reject(new Error("setup lists no models")),
		runner: () => ({ ok: false, error: "unused" }),
		...extra,
	};
}

// A plan login that reports the given login, and counts each check.
function planLogin(plan: Ready): { login: PlanLogin; checks: () => number } {
	let checks = 0;

	return {
		login: {
			label: "Claude plan",
			check: () => {
				checks += 1;

				return Promise.resolve(plan);
			},
			use: () => undefined,
		},
		checks: () => checks,
	};
}

// anthropic with a key and a plan login, openai without a key and with a
// browser sign-in, and google with only an API key mode, which has no key.
function fakeProviders(login: PlanLogin, key: Ready = READY): ProviderDef[] {
	return [
		{ name: "anthropic", modes: { "api-key": mode(key), "agent-sdk": mode(READY, { planLogin: login }) } },
		{ name: "openai", modes: { "api-key": mode(NO_KEY), subscription: mode(NO_PLAN, { signIn: { label: "Continue with ChatGPT", run: () => Promise.resolve({ ok: true, secret: "token" }) } }) } },
		{ name: "google", modes: { "api-key": mode(NO_KEY) } },
	];
}

describe("setupOptions", () => {
	test("lists each run mode with its providers, whether each is ready, and its sign-in", () => {
		const { login, checks } = planLogin(READY);

		expect(setupOptions(configWithKeys({}), fakeProviders(login))).toEqual([
			{
				mode: "api-key",
				label: "API key",
				providers: [
					{ name: "anthropic", ready: READY, signIn: undefined },
					{ name: "openai", ready: NO_KEY, signIn: undefined },
					{ name: "google", ready: NO_KEY, signIn: undefined },
				],
			},
			{ mode: "subscription", label: "Subscription token", providers: [{ name: "openai", ready: NO_PLAN, signIn: "Continue with ChatGPT" }] },
			{ mode: "agent-sdk", label: "Agent SDK", providers: [{ name: "anthropic", ready: READY, signIn: undefined }] },
		]);
		expect(checks()).toBe(0);
	});

	test("lists a run mode that no provider has with no providers", () => {
		const { login } = planLogin(READY);
		const options = setupOptions(configWithKeys({}), fakeProviders(login).filter(({ name }) => name === "google"));

		expect(options.map(({ mode, providers }) => [mode, providers.length])).toEqual([["api-key", 1], ["subscription", 0], ["agent-sdk", 0]]);
	});

	test("reads whether a provider is ready from the config", () => {
		const keyed = mode(READY, { ready: (config) => config.providers.google?.apiKey === undefined ? NO_KEY : READY });
		const providers: ProviderDef[] = [{ name: "google", modes: { "api-key": keyed } }];

		expect(setupOptions(configWithKeys({}), providers)[0].providers[0].ready).toEqual(NO_KEY);
		expect(setupOptions(configWithKeys({ google: { apiKey: "key" } }), providers)[0].providers[0].ready).toEqual(READY);
	});
});

describe("signInOptions", () => {
	test("lists the plan and the API key, each ready or with its reason", async () => {
		const { login, checks } = planLogin(NO_PLAN);

		expect(await signInOptions(configWithKeys({}), fakeProviders(login), "agent-sdk", "anthropic")).toEqual([
			{ choice: "plan", label: "Claude plan", ready: NO_PLAN },
			{ choice: "api-key", label: "API key", ready: READY },
		]);
		expect(checks()).toBe(1);
	});

	test("reads the API key's reason from the provider's API key mode", async () => {
		const { login } = planLogin(READY);
		const options = await signInOptions(configWithKeys({}), fakeProviders(login, NO_KEY), "agent-sdk", "anthropic");

		expect(options.map(({ ready }) => ready)).toEqual([READY, NO_KEY]);
	});

	test("says when the provider has no API key mode", async () => {
		const { login } = planLogin(READY);
		const providers: ProviderDef[] = [{ name: "anthropic", modes: { "agent-sdk": mode(READY, { planLogin: login }) } }];
		const options = await signInOptions(configWithKeys({}), providers, "agent-sdk", "anthropic");

		expect(options[1].ready).toEqual({ ok: false, reason: "anthropic has no API key mode" });
	});

	test.each([
		["a mode without a plan login", "api-key", "anthropic"],
		["a mode the provider doesn't have", "subscription", "anthropic"],
		["a provider that isn't listed", "agent-sdk", "xai"],
	] as const)("lists none for %s, and checks no plan", async (_case, runMode, provider) => {
		const { login, checks } = planLogin(READY);

		expect(await signInOptions(configWithKeys({}), fakeProviders(login), runMode, provider)).toEqual([]);
		expect(checks()).toBe(0);
	});
});
