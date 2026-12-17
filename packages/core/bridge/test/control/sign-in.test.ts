// Tests: docs/design/core/bridge-window/control/setup.md#sign-in

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { setupCalls } from "../../src/control/setup.js";
import { keepPlanSignIn, signInCalls, signInToPlan } from "../../src/control/sign-in.js";
import type { SecretResult } from "../../src/model/providers/mode.js";
import type { ProviderDef } from "../../src/model/providers/provider.js";
import { settingsStore } from "../../src/settings.js";
import { configWithKeys, realProviders } from "../model/fake-providers.js";
import { countingLists, setupContext, withPlanSignIn, withSignIn } from "./fake-setup.js";
import { fakeStore } from "./fake-store.js";

let root: string;
let file: string;

beforeEach(() => {
	root = fs.mkdtempSync(path.join(os.tmpdir(), "sign-in-"));
	file = path.join(root, "sentient-systems.yaml");
});

afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
});

function signingIn(providers: ProviderDef[], store = fakeStore()): { calls: ReturnType<typeof signInCalls>; context: ReturnType<typeof setupContext> } {
	const context = setupContext({ path: file, providers, store });

	return { calls: signInCalls(context), context };
}

test("signInToPlan refuses a provider with no plan to sign in to, logging nothing", async () => {
	const warn = vi.fn();

	expect(await signInToPlan({ providers: realProviders(), logger: { warn } }, "google")).toEqual({ ok: false, errors: ["google has no plan to sign in to"] });
	expect(warn).not.toHaveBeenCalled();
});

test("keepPlanSignIn sets keep on every plan, and none on a provider with no plan", () => {
	const keeps: string[] = [];
	const providers = realProviders().map((provider) => ({
		...provider,
		modes: Object.fromEntries(Object.entries(provider.modes).map(([name, mode]) => [name, mode.signIn === undefined ? mode : { ...mode, signIn: { ...mode.signIn, setKeep: (keep: boolean) => keeps.push(`${provider.name} ${keep}`) } }])),
	}));
	const settings = settingsStore(configWithKeys({}), file, vi.fn());

	fs.writeFileSync(file, "keepPlanSignIn: \"\"\n");
	keepPlanSignIn({ settings, providers }, true);
	expect(keeps).toEqual(["openai true"]);
	expect(settings.config.keepPlanSignIn).toBe(true);
	expect(fs.readFileSync(file, "utf8")).toBe("keepPlanSignIn: true\n");
});

describe("signIn", () => {
	test("waits in the status until the sign-in ends, and saves no keep answer", async () => {
		const plan = withPlanSignIn({ ok: true, secret: "token" });
		const { calls, context } = signingIn(plan.providers);
		const waiting = calls.signIn("openai");

		expect(context.store.status()).toMatchObject({ signIn: { state: "waiting" }, actions: { "sign-in": { acts: false, reason: "A sign-in is waiting" } } });
		expect(await calls.signIn("openai")).toEqual({ ok: false, errors: ["A sign-in is waiting"] });
		plan.answer();
		expect(await waiting).toEqual({ ok: true });
		expect(plan.runs()).toBe(1);
		expect(plan.keeps).toEqual([]);
		expect(fs.existsSync(file)).toBe(false);
		expect(context.store.status()).toMatchObject({ signIn: { state: "none" }, actions: { "sign-in": { acts: true } } });
	});

	test("returns and logs the reason a sign-in failed", async () => {
		const plan = withPlanSignIn({ ok: false, error: "The ChatGPT sign-in was cancelled" });
		const { calls, context } = signingIn(plan.providers);
		const warn = vi.spyOn(context.logger, "warn");

		plan.answer();
		expect(await calls.signIn("openai")).toEqual({ ok: false, errors: ["The ChatGPT sign-in was cancelled"] });
		expect(warn).toHaveBeenCalledWith("sign_in_failed", "The ChatGPT sign-in was cancelled");
	});

	test("shows a failed sign-in in the status until the next sign-in, and clears it when that one works", async () => {
		let result: SecretResult = { ok: false, error: "The ChatGPT sign-in was cancelled" };
		const { calls, context } = signingIn(withSignIn({ label: "Continue with ChatGPT", run: () => Promise.resolve(result), setKeep: () => undefined }));

		await calls.signIn("openai");
		expect(context.store.status().signIn).toEqual({ state: "failed", provider: "openai", error: "The ChatGPT sign-in was cancelled" });

		result = { ok: true, secret: "token" };

		const again = calls.signIn("openai");

		expect(context.store.status().signIn).toEqual({ state: "waiting" });
		await again;
		expect(context.store.status().signIn).toEqual({ state: "none" });
	});

	test("ends a sign-in that throws as a failure, and shows it in the status", async () => {
		const { calls, context } = signingIn(withSignIn({ label: "Continue with ChatGPT", run: () => Promise.reject(new Error("port in use")), setKeep: () => undefined }));
		const warn = vi.spyOn(context.logger, "warn");

		expect(await calls.signIn("openai")).toEqual({ ok: false, errors: ["The sign-in failed: Error: port in use"] });
		expect(context.store.status().signIn).toEqual({ state: "failed", provider: "openai", error: "The sign-in failed: Error: port in use" });
		expect(warn).toHaveBeenCalledWith("sign_in_failed", "The sign-in failed: Error: port in use");
	});

	test.each([[{ phase: "running" }, "A run plays"], [{ connection: "mcp" }, "The MCP client plays the turns"]] as const)("with %o, refuses with the reason and runs no sign-in", async (state, reason) => {
		const plan = withPlanSignIn({ ok: true, secret: "token" });
		const { calls } = signingIn(plan.providers, fakeStore(state));

		expect(await calls.signIn("openai")).toEqual({ ok: false, errors: [reason] });
		expect(plan.runs()).toBe(0);
	});

	test("refuses a provider with no plan sign-in, or none in the list, before it waits", async () => {
		const { calls, context } = signingIn(withPlanSignIn({ ok: true, secret: "token" }).providers);
		const refused = calls.signIn("google");

		expect(context.store.status().signIn).toEqual({ state: "none" });
		expect(await refused).toEqual({ ok: false, errors: ["google has no plan to sign in to"] });
		expect(await signingIn([]).calls.signIn("openai")).toEqual({ ok: false, errors: ["openai has no plan to sign in to"] });
		expect(fs.existsSync(file)).toBe(false);
	});

	test("makes the model lists fetch again, since it may change what they hold", async () => {
		const plan = withPlanSignIn({ ok: false, error: "The ChatGPT sign-in was cancelled" });
		const counted = countingLists(plan.providers);
		const context = setupContext({ path: file, providers: counted.providers });
		const { modelOptions } = setupCalls(context);

		await modelOptions({ mode: "api-key", provider: "openai" });
		plan.answer();
		await signInCalls(context).signIn("openai");
		await modelOptions({ mode: "api-key", provider: "openai" });

		expect(counted.lists()).toBe(2);
	});
});

describe("setKeepSignIn and keepSignIn", () => {
	test("save the answer with its comments, and set the plan's keep with no sign-in", () => {
		const plan = withPlanSignIn({ ok: true, secret: "token" });
		const { calls, context } = signingIn(plan.providers);

		expect(calls.keepSignIn()).toBe(false);

		fs.writeFileSync(file, "# Asked once.\nkeepPlanSignIn: \"\"\n");
		calls.setKeepSignIn(true);
		expect(fs.readFileSync(file, "utf8")).toBe("# Asked once.\nkeepPlanSignIn: true\n");
		expect(context.settings.config.keepPlanSignIn).toBe(true);
		expect(calls.keepSignIn()).toBe(true);

		calls.setKeepSignIn(false);
		expect(fs.readFileSync(file, "utf8")).toBe("# Asked once.\nkeepPlanSignIn: false\n");
		expect(plan.keeps).toEqual([true, false]);
		expect(plan.runs()).toBe(0);
	});

	test("act while a run plays and while a sign-in waits, since they only move the tokens", async () => {
		const plan = withPlanSignIn({ ok: true, secret: "token" });
		const { calls, context } = signingIn(plan.providers);
		const waiting = calls.signIn("openai");

		calls.setKeepSignIn(true);
		plan.answer();
		await waiting;
		context.store.set({ phase: "running" });
		calls.setKeepSignIn(false);

		expect(plan.keeps).toEqual([true, false]);
	});

	test("warn and keep the answer and the plan's keep for this session when the answer can't be saved", () => {
		const plan = withPlanSignIn({ ok: true, secret: "token" });
		const { calls, context } = signingIn(plan.providers);
		const warn = vi.spyOn(context.logger, "warn");

		// A folder where the temporary file goes makes the write fail.
		fs.mkdirSync(`${file}.tmp`);
		calls.setKeepSignIn(true);
		expect(warn).toHaveBeenCalledExactlyOnceWith("setting_warning", expect.stringMatching(/^Couldn't save keepPlanSignIn to .*, so it holds for this session only: /));
		expect(calls.keepSignIn()).toBe(true);
		expect(plan.keeps).toEqual([true]);
	});
});
