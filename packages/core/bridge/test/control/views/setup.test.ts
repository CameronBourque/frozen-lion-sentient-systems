// Tests for control/views/setup.ts.

import { describe, expect, test } from "vitest";
import type { Action } from "../../../src/control/actions.js";
import type { ModelOption, RunModeOption } from "../../../src/model/setup.js";
import { NO_PRICE } from "../../../src/config.js";
import { type Draft, type ModelsRead, SETUP_FIELD_NAMES, type SetupState, choiceOf, hasApplied, modelsInput, setupFields, startDraft, withEffort, withMode, withModel, withModels, withProvider } from "../../../src/control/views/setup.js";

const MODES: RunModeOption[] = [
	{
		mode: "api-key",
		label: "API key",
		providers: [
			{ name: "openai", ready: { ok: true } },
			{ name: "google", ready: { ok: false, reason: "google has no API key" } },
		],
	},
	{
		mode: "subscription",
		label: "Subscription token",
		providers: [
			{ name: "openai", ready: { ok: true }, signIn: "Sign in with ChatGPT" },
			{ name: "google", ready: { ok: false, reason: "google has no plan" } },
		],
	},
	{ mode: "agent-sdk", label: "Agent SDK", providers: [{ name: "anthropic", ready: { ok: true } }] },
];

const model = (id: string, efforts: ModelOption["efforts"], warning?: string): ModelOption => ({ id, label: `${id} ($1 in)`, price: NO_PRICE, efforts, ...warning === undefined ? {} : { warning } });

const GPT = model("gpt-5", [{ effort: "low", label: "Low" }, { effort: "high", label: "High" }]);
const MINI = model("gpt-5-mini", [{ effort: "low", label: "Low" }], "OpenRouter lists no price for gpt-5-mini");

const READ: ModelsRead = { state: "read", ok: true, models: [GPT, MINI], warnings: [] };

const DRAFT: Draft = { mode: "api-key", provider: "openai", id: "gpt-5", effort: "high" };

const state = (changes: Partial<SetupState> = {}): SetupState => ({ modes: MODES, draft: DRAFT, models: READ, ...changes });

const ACTS = { acts: true } as const;

const fieldsOf = (changes: Partial<SetupState> = {}) => setupFields(state(changes), ACTS).fields;

// Why an off field or button is off, or undefined while it acts.
const reasonOf = (action: Action): string | undefined => action.acts ? undefined : action.reason;

describe("startDraft", () => {
	test("starts on the saved setup with none applied, and on the applied one over it", () => {
		const saved = { mode: "subscription" as const, provider: "openai" as const, id: "gpt-5", effort: "low" as const };

		expect(startDraft({ model: undefined, mode: undefined }, saved)).toEqual(saved);
		expect(startDraft({ model: undefined, mode: undefined }, { ...saved, provider: "" })).toEqual({ mode: "api-key", provider: "", id: "", effort: "" });
		expect(startDraft({ model: { provider: "google", id: "gemini-3", effort: "", priced: true }, mode: "api-key" }, saved)).toEqual({ mode: "api-key", provider: "google", id: "gemini-3", effort: "" });
	});

	test("says whether a setup is applied", () => {
		expect(hasApplied({ model: { provider: "openai", id: "gpt-5", effort: "", priced: true }, mode: "api-key" })).toBe(true);
		expect(hasApplied({ model: undefined, mode: undefined })).toBe(false);
		expect(hasApplied({ model: { provider: "", id: "", effort: "", priced: false }, mode: "end-turn-only" })).toBe(false);
	});

	test("starts on the applied setup", () => {
		expect(startDraft({ model: { provider: "openai", id: "gpt-5", effort: "high", priced: true }, mode: "subscription" })).toEqual({ ...DRAFT, mode: "subscription" });
	});

	test("starts blank in API key mode with no setup, or with --end-turn-only's", () => {
		const blank = { mode: "api-key", provider: "", id: "", effort: "" };

		expect(startDraft({ model: undefined, mode: undefined })).toEqual(blank);
		expect(startDraft({ model: { provider: "", id: "", effort: "", priced: true }, mode: "end-turn-only" })).toEqual(blank);
	});
});

describe("draft changes", () => {
	test("a mode keeps a provider it holds, with the model and effort", () => {
		expect(withMode(DRAFT, MODES, "subscription")).toEqual({ ...DRAFT, mode: "subscription" });
	});

	test("a mode drops a provider it doesn't hold, with the model and effort", () => {
		expect(withMode(DRAFT, MODES, "agent-sdk")).toEqual({ mode: "agent-sdk", provider: "", id: "", effort: "" });
	});

	test("a mode drops a provider it hides", () => {
		expect(withMode({ ...DRAFT, provider: "google" }, MODES, "subscription")).toEqual({ mode: "subscription", provider: "", id: "", effort: "" });
	});

	test("a provider drops the model and effort", () => {
		expect(withProvider(DRAFT, "google")).toEqual({ mode: "api-key", provider: "google", id: "", effort: "" });
	});

	test("a model keeps an effort it offers, and drops one it doesn't", () => {
		expect(withModel({ ...DRAFT, effort: "low" }, READ, "gpt-5-mini")).toEqual({ ...DRAFT, id: "gpt-5-mini", effort: "low" });
		expect(withModel(DRAFT, READ, "gpt-5-mini")).toEqual({ ...DRAFT, id: "gpt-5-mini", effort: "" });
		expect(withModel(DRAFT, undefined, "gpt-5")).toEqual({ ...DRAFT, effort: "" });
	});

	test("an effort is set", () => {
		expect(withEffort(DRAFT, "low")).toEqual({ ...DRAFT, effort: "low" });
	});

	test("a list that loaded drops a model it doesn't hold", () => {
		expect(withModels({ ...DRAFT, id: "gpt-4" }, READ)).toEqual({ ...DRAFT, id: "", effort: "" });
	});

	test("a list that loaded keeps a model it holds, and drops an effort it doesn't offer", () => {
		expect(withModels(DRAFT, READ)).toEqual(DRAFT);
		expect(withModels({ ...DRAFT, id: "gpt-5-mini" }, READ)).toEqual({ ...DRAFT, id: "gpt-5-mini", effort: "" });
	});

	test("a list that failed, or a draft with no model, keeps the draft", () => {
		const blank = { ...DRAFT, id: "", effort: "" } as const;

		expect(withModels(DRAFT, { state: "read", ok: false, error: "401", warnings: [] })).toEqual(DRAFT);
		expect(withModels(DRAFT, { state: "loading" })).toEqual(DRAFT);
		expect(withModels(blank, READ)).toEqual(blank);
	});

	test("the choice is the draft's fields", () => {
		expect(choiceOf(DRAFT)).toEqual({ mode: "api-key", provider: "openai", id: "gpt-5", effort: "high" });
	});
});

describe("the key field", () => {
	test("shows once a provider is picked in API key mode, with the list's error", () => {
		expect(fieldsOf().key).toEqual({ shows: true, provider: "openai", error: "" });
		expect(fieldsOf({ models: { state: "read", ok: false, error: "openai refused the key", warnings: [] } }).key).toEqual({ shows: true, provider: "openai", error: "openai refused the key" });
	});

	test("doesn't show with no provider, or in a plan mode", () => {
		expect(fieldsOf({ draft: { ...DRAFT, provider: "" } }).key).toEqual({ shows: false });
		expect(fieldsOf({ draft: { ...DRAFT, mode: "subscription" } }).key).toEqual({ shows: false });
	});
});

// The subscription mode with a ChatGPT plan that isn't signed in.
const NOT_SIGNED_IN: RunModeOption[] = [{ mode: "subscription", label: "Subscription token", providers: [{ name: "openai", ready: { ok: false, reason: "Not signed in to a ChatGPT plan" }, signIn: "Continue with ChatGPT" }] }];

const SUBSCRIPTION: Draft = { ...DRAFT, mode: "subscription" };

describe("the sign-in field", () => {
	test("shows the picked provider's sign-in, and whether its plan is signed in", () => {
		expect(fieldsOf({ draft: SUBSCRIPTION }).signIn).toEqual({ shows: true, provider: "openai", label: "Sign in with ChatGPT", signedIn: true });
		expect(fieldsOf({ modes: NOT_SIGNED_IN, draft: SUBSCRIPTION }).signIn).toEqual({ shows: true, provider: "openai", label: "Continue with ChatGPT", signedIn: false });
	});

	test("doesn't show for a provider with no sign-in, or none picked", () => {
		expect(fieldsOf().signIn).toEqual({ shows: false });
		expect(fieldsOf({ draft: { ...SUBSCRIPTION, provider: "google" } }).signIn).toEqual({ shows: false });
		expect(fieldsOf({ draft: { ...SUBSCRIPTION, provider: "" } }).signIn).toEqual({ shows: false });
	});
});

describe("modelsInput", () => {
	test("asks for a ready provider's models in the draft's mode", () => {
		expect(modelsInput(state())).toEqual({ mode: "api-key", provider: "openai" });
	});

	test("asks for none while the provider isn't picked or isn't ready", () => {
		expect(modelsInput(state({ draft: { ...DRAFT, provider: "" } }))).toBeUndefined();
		expect(modelsInput(state({ draft: { ...DRAFT, provider: "google" } }))).toBeUndefined();
	});
});

describe("setupFields", () => {
	test("gives the fields in the order each front end shows them", () => {
		expect(Object.keys(fieldsOf())).toEqual([...SETUP_FIELD_NAMES]);
	});

	test("gives the run modes, with a mode that has no providers off", () => {
		const mode = fieldsOf({ modes: [MODES[0], { ...MODES[2], providers: [] }] }).mode;

		expect(mode.value).toBe("api-key");
		expect(mode.options.map(({ mode: name, acts }) => [name, acts])).toEqual([["api-key", true], ["agent-sdk", false]]);
		expect(reasonOf(mode.options[1])).toBe("No provider plays in this mode yet");
	});

	test("the run mode and provider fields are off until the modes are read", () => {
		const fields = fieldsOf({ modes: [] });

		expect(fields.mode).toEqual({ shows: true, acts: false, reason: "Reading the run modes", options: [], value: "api-key", notes: [] });
		expect(reasonOf(fields.provider)).toBe("Reading the run modes");
	});

	test("lists the mode's providers, and acts on each field of a filled choice", () => {
		const { fields, save } = setupFields(state(), ACTS);

		expect(fields.provider.options.map(({ name }) => name)).toEqual(["openai", "google"]);
		expect(fields.provider.value).toBe("openai");
		expect(fields.provider.notes).toEqual([]);
		expect(fields.model).toEqual({ shows: true, acts: true, options: [GPT, MINI], value: "gpt-5", notes: [] });
		expect(fields.effort).toEqual({ shows: true, acts: true, options: GPT.efforts, value: "high", notes: [] });
		expect(save).toEqual(ACTS);
	});

	test("the model and effort fields are off until a provider is picked", () => {
		const { fields, save } = setupFields(state({ draft: { ...DRAFT, provider: "", id: "", effort: "" }, models: undefined }), ACTS);

		expect(fields.model).toEqual({ shows: true, acts: false, reason: "Pick a provider first", options: [], value: "", notes: [] });
		expect(reasonOf(fields.effort)).toBe("Pick a provider first");
		expect(save).toEqual({ acts: false, reason: "Pick a provider" });
	});

	test("a plan mode hides a provider that isn't ready and has no sign-in, and notes its reason", () => {
		const { fields, save } = setupFields(state({ draft: { mode: "subscription", provider: "google", id: "", effort: "" }, models: undefined }), ACTS);

		expect(fields.provider.options.map(({ name }) => name)).toEqual(["openai"]);
		expect(fields.provider.notes).toEqual(["google has no plan"]);
		expect(reasonOf(fields.model)).toBe("Pick a provider first");
		expect(save).toEqual({ acts: false, reason: "Pick a provider first" });
		expect(fields.key).toEqual({ shows: false });
	});

	test("API key mode shows a provider with no key, since the key field fixes it", () => {
		expect(fieldsOf().provider.options.map(({ name }) => name)).toEqual(["openai", "google"]);
	});

	test("a mode where no provider shows is off, with each one's reason", () => {
		const noPlans: RunModeOption = { mode: "subscription", label: "Subscription token", providers: [{ name: "openai", ready: { ok: false, reason: "openai has no plan" } }, { name: "google", ready: { ok: false, reason: "google has no plan" } }] };
		const mode = fieldsOf({ modes: [MODES[0], noPlans] }).mode;

		expect(reasonOf(mode.options[1])).toBe("openai has no plan. google has no plan");
	});

	test("a provider that isn't signed in asks for the sign-in, which stands for its note", () => {
		const { fields, save } = setupFields(state({ modes: NOT_SIGNED_IN, draft: { ...SUBSCRIPTION, id: "", effort: "" }, models: undefined }), ACTS);

		expect(fields.provider.notes).toEqual([]);
		expect(reasonOf(fields.model)).toBe("Sign in first");
		expect(reasonOf(fields.effort)).toBe("Sign in first");
		expect(save).toEqual({ acts: false, reason: "Sign in first" });
	});

	test("a provider with no API key asks for one, and the key field stands for its note", () => {
		const { fields, save } = setupFields(state({ draft: { ...DRAFT, provider: "google", id: "", effort: "" }, models: undefined }), ACTS);

		expect(fields.provider.notes).toEqual([]);
		expect(reasonOf(fields.model)).toBe("Set a valid API key first");
		expect(reasonOf(fields.effort)).toBe("Set a valid API key first");
		expect(save).toEqual({ acts: false, reason: "Set a valid API key first" });
		expect(fields.key).toEqual({ shows: true, provider: "google", error: "" });
	});

	test("the fields are off while the list loads", () => {
		expect(reasonOf(fieldsOf({ models: { state: "loading" } }).model)).toBe("Reading the provider's models");
		expect(reasonOf(fieldsOf({ models: undefined }).effort)).toBe("Reading the provider's models");
	});

	test("a list that failed in a plan mode gives its error, with its warnings", () => {
		const { fields, save } = setupFields(state({ draft: { ...DRAFT, mode: "subscription" }, models: { state: "read", ok: false, error: "openai refused the plan", warnings: ["OpenRouter's list failed"] } }), ACTS);

		expect(fields.model).toEqual({ shows: true, acts: false, reason: "openai refused the plan", options: [], value: "gpt-5", notes: ["OpenRouter's list failed"] });
		expect(save).toEqual({ acts: false, reason: "openai refused the plan" });
		expect(fields.key).toEqual({ shows: false });
	});

	test("a list that failed in API key mode puts its error under the key, and asks for a valid key", () => {
		const { fields, save } = setupFields(state({ models: { state: "read", ok: false, error: "openai refused the key", warnings: ["OpenRouter's list failed"] } }), ACTS);

		expect(fields.key).toEqual({ shows: true, provider: "openai", error: "openai refused the key" });
		expect(fields.model).toEqual({ shows: true, acts: false, reason: "Set a valid API key first", options: [], value: "gpt-5", notes: ["OpenRouter's list failed"] });
		expect(save).toEqual({ acts: false, reason: "Set a valid API key first" });
	});

	test("notes the list's warnings and the chosen model's warning", () => {
		const fields = fieldsOf({ draft: { ...DRAFT, id: "gpt-5-mini" }, models: { ...READ, warnings: ["OpenRouter's list failed"] } });

		expect(fields.model.notes).toEqual(["OpenRouter's list failed", "OpenRouter lists no price for gpt-5-mini"]);
	});

	test("the effort field is off until a model is picked", () => {
		const { fields, save } = setupFields(state({ draft: { ...DRAFT, id: "", effort: "" } }), ACTS);

		expect(fields.effort).toEqual({ shows: true, acts: false, reason: "Pick a model first", options: [], value: "", notes: [] });
		expect(save).toEqual({ acts: false, reason: "Pick a model" });
	});

	test("Save is off until an effort is picked", () => {
		expect(setupFields(state({ draft: { ...DRAFT, effort: "" } }), ACTS).save).toEqual({ acts: false, reason: "Pick an effort" });
	});

	test("Save is off with the setup action's reason", () => {
		const setup = { acts: false, reason: "A run plays" } as const;

		expect(setupFields(state(), setup).save).toBe(setup);
	});
});
