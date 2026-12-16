// Tests for model/picker.ts, with scripted answers in place of the menus and
// a fake model list. The Run mode menu has its own script, which picks API key
// once it runs out.

import { describe, expect, test } from "vitest";
import { type Config, DEFAULT_JOURNAL_ENTRIES, DEFAULT_LIMITS, DEFAULT_MCP_PORT, type ModelSetting, NO_PRICE } from "../../src/config.js";
import { NO_MODEL } from "../no-model.js";
import type { ListResult, ModelInfo } from "../../src/model/list-models.js";
import type { FactsResult } from "../../src/model/model-facts.js";
import { modelLists } from "../../src/control/model-lists.js";
import { type PickOptions, type PickResult, type PickerIo, pickModel, savedModelWarning } from "../../src/model/picker.js";
import type { CallModeSupport, ModeSupport, Ready, SignInChoice } from "../../src/model/providers/provider.js";
import type { SetupChoice } from "../../src/model/setup.js";
import { providersListing, realProviders } from "./fake-providers.js";

const MODELS: ListResult = {
	ok: true,
	models: [{ id: "model-a", name: "Model A" }, { id: "model-b", name: "model-b" }],
};

// Both models call tools and reason at every provider, with every effort
// level, and neither has a price.
const TOOLS = { supported_parameters: ["tools"], reasoning: {} };
const TOOL_FACTS: FactsResult = {
	ok: true,
	facts: Object.fromEntries(["anthropic", "openai", "google"].flatMap((provider) => [[`${provider}/model-a`, TOOLS], [`${provider}/model-b`, TOOLS]])),
};

// The config file has an answer on keeping a plan's sign-in, so a plan that
// is signed in signs in with no question.
function configWith(keys: string[], model: ModelSetting = NO_MODEL): Config {
	return {
		schemaVersion: 2,
		logLevel: "decisions",
		providers: Object.fromEntries(keys.map((provider) => [provider, { apiKey: `${provider}-key` }])),
		model,
		keepPlanSignIn: false,
		connection: "",
		mcpPort: DEFAULT_MCP_PORT,
		journalEntries: DEFAULT_JOURNAL_ENTRIES,
		limits: DEFAULT_LIMITS,
	};
}

// The config of the pick in progress, which scriptedIo's model list reads.
let picking: Config;

function pick(config: Config, io: PickerIo, options?: Partial<PickOptions>): Promise<PickResult> {
	picking = config;

	return pickModel(config, io, options);
}

// back is the row Esc chooses, recorded only when the menu has one.
interface Asked {
	title: string;
	labels: string[];
	start: number;
	back?: number;
}

// A scripted answer: a row, Esc, which answers the menu's back row, or
// undefined for Ctrl+C.
type Answer = number | "esc" | undefined;

const answer = (row: Answer, back: number | undefined): number | undefined => row === "esc" ? back : row;

// Answers each menu with the next row in the script, and records what it
// asked and warned. The model list is the control layer's, over the providers
// the test sets, with nothing kept between reads.
// A list of results answers each list call in turn, and repeats the last.
function scriptedIo(rows: Answer[], list: ListResult | ListResult[] = MODELS, facts: FactsResult = TOOL_FACTS, modeRows: Answer[] = []) {
	const lists = Array.isArray(list) ? [...list] : [list];
	const asked: Asked[] = [];
	const modesAsked: Asked[] = [];
	const warnings: string[] = [];
	const debugs: string[] = [];
	const listed: string[] = [];
	const io: PickerIo = {
		ask: (title, labels, start, back) => {
			const menu = { title, labels, start, ...(back === undefined ? {} : { back }) };

			if (title === "Run mode") {
				modesAsked.push(menu);

				return Promise.resolve(modeRows.length > 0 ? answer(modeRows.shift(), back) : 0);
			}

			asked.push(menu);

			return Promise.resolve(answer(rows.shift(), back));
		},
		providers: providersListing((provider, config) => {
			listed.push(`${provider} ${config.providers[provider]?.apiKey}`);

			return Promise.resolve(lists.length > 1 ? lists.shift() as ListResult : lists[0]);
		}),
		listModels: (listing) => modelLists({ config: picking, providers: io.providers, facts: () => Promise.resolve(facts), logger: { warn: (_event, text) => warnings.push(text) }, now: () => new Date() }).read(listing),
		signIn: () => Promise.reject(new Error("unused")),
		warn: (text) => warnings.push(text),
		debug: (event, text) => debugs.push(`${event}: ${text}`),
	};

	return { io, asked, modesAsked, warnings, debugs, listed };
}

// A plan mode for openai only, and the control layer's sign-in, which records
// each sign-in with its keep. A sign-in that works makes the plan ready, as
// saving the tokens does.
function withPlan(io: PickerIo, ready: boolean, signedIn: { ok: boolean } = { ok: true }): string[] {
	const signIns: string[] = [];
	let isReady = ready;
	const plan: CallModeSupport = {
		ready: () => isReady ? { ok: true } : { ok: false, reason: "Not signed in" },
		signIn: { label: "Continue with ChatGPT", run: () => Promise.reject(new Error("unused")) },
		listModels: () => Promise.resolve(MODELS),
		model: () => ({ ok: false, error: "unused" }),
		runner: () => ({ ok: false, error: "unused" }),
	};

	io.providers = io.providers.map((provider) => provider.name === "openai" ? { ...provider, modes: { ...provider.modes, subscription: plan } } : provider);

	io.signIn = (provider, { keep }) => {
		signIns.push(`${provider} ${keep}`);
		isReady ||= signedIn.ok;

		return Promise.resolve(signedIn);
	};

	return signIns;
}

describe("pickModel", () => {
	test("asks for the provider, the model, and the effort", async () => {
		const { io, asked, listed } = scriptedIo([1, 1, 5]);

		expect(await pick(configWith(["anthropic", "openai"]), io)).toEqual({
			result: "picked",
			choice: { mode: "api-key", provider: "openai", id: "model-b", effort: "high" },
		});
		expect(asked.map(({ title }) => title)).toEqual(["Provider", "openai model", "Effort"]);
		expect(asked[0].labels).toEqual(["anthropic", "openai"]);
		expect(asked[1].labels).toEqual(["Model A (model-a), no price", "model-b, no price"]);
		expect(listed).toEqual(["openai openai-key"]);
	});

	test("skips the provider menu when only one provider has a key", async () => {
		const { io, asked } = scriptedIo([0, 0]);

		expect(await pick(configWith(["google"]), io)).toEqual({
			result: "picked",
			choice: { mode: "api-key", provider: "google", id: "model-a", effort: "provider-default" },
		});
		expect(asked.map(({ title }) => title)).toEqual(["google model", "Effort"]);
	});

	test("starts each menu on the saved choice", async () => {
		const saved: ModelSetting = { mode: "api-key", provider: "openai", id: "model-b", effort: "low", price: NO_PRICE };
		const { io, asked } = scriptedIo([1, 1, 3]);

		await pick(configWith(["anthropic", "openai"], saved), io);

		expect(asked.map(({ start }) => start)).toEqual([1, 1, 3]);
	});

	test("starts each menu on the choice it is given, not the saved model", async () => {
		const from: SetupChoice = { mode: "api-key", provider: "openai", id: "model-b", effort: "low" };
		const { io, asked } = scriptedIo([1, 1, 3]);

		await pick(configWith(["anthropic", "openai"]), io, { from });

		expect(asked.map(({ start }) => start)).toEqual([1, 1, 3]);
	});

	test("starts on the first row when the saved choice isn't listed", async () => {
		const saved: ModelSetting = { mode: "api-key", provider: "openai", id: "retired", effort: "", price: NO_PRICE };
		const { io, asked } = scriptedIo([0, 0]);

		await pick(configWith(["openai"], saved), io);

		expect(asked.map(({ start }) => start)).toEqual([0, 0]);
	});

	describe("Esc", () => {
		test("goes back from each menu after the Run mode menu, with no row of its own", async () => {
			const { io, asked } = scriptedIo([1, 1, 5]);

			await pick(configWith(["anthropic", "openai"]), io);

			expect(asked.map(({ labels, back }) => back === labels.length)).toEqual([true, true, true]);
		});

		test("in the Effort menu, asks for the model again, on the model last chosen", async () => {
			const { io, asked } = scriptedIo([1, 1, "esc", 0, 0]);

			expect(await pick(configWith(["anthropic", "openai"]), io)).toEqual({
				result: "picked",
				choice: { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default" },
			});
			expect(asked.map(({ title }) => title)).toEqual(["Provider", "openai model", "Effort", "openai model", "Effort"]);
			expect(asked[3].start).toBe(1);
		});

		test("in the model menu, asks for the provider again, on the provider last chosen", async () => {
			const { io, asked } = scriptedIo([1, "esc", 0, 0, 0]);

			expect(await pick(configWith(["anthropic", "openai"]), io)).toMatchObject({ result: "picked", choice: { provider: "anthropic" } });
			expect(asked.map(({ title }) => title)).toEqual(["Provider", "openai model", "Provider", "anthropic model", "Effort"]);
			expect(asked[2].start).toBe(1);
		});

		test("in the Provider menu, asks for the run mode again", async () => {
			const { io, asked, modesAsked } = scriptedIo(["esc", 0, 0, 0]);

			await pick(configWith(["anthropic", "openai"]), io);

			expect(modesAsked).toHaveLength(2);
			expect(asked.map(({ title }) => title)).toEqual(["Provider", "Provider", "anthropic model", "Effort"]);
		});

		test("passes a menu the picker skipped, back to the Run mode menu", async () => {
			const { io, asked, modesAsked } = scriptedIo(["esc", 0, 0]);

			await pick(configWith(["google"]), io);

			expect(modesAsked).toHaveLength(2);
			expect(asked.map(({ title }) => title)).toEqual(["google model", "google model", "Effort"]);
		});
	});

	describe("run mode", () => {
		test("lists every mode and Quit, starting on the saved mode", async () => {
			const { io, modesAsked } = scriptedIo([0, 0]);

			await pick(configWith(["openai"]), io);

			expect(modesAsked).toEqual([{
				title: "Run mode",
				labels: ["API key", "Subscription token (not available yet)", "Agent SDK (not available yet)", "Quit"],
				start: 0,
			}]);
		});

		test("starts on the mode of the choice it is given", async () => {
			const from: SetupChoice = { mode: "subscription", provider: "openai", id: "model-a", effort: "" };
			const { io, modesAsked } = scriptedIo([0, 0], MODELS, TOOL_FACTS, [0]);

			await pick(configWith(["openai"]), io, { from });

			expect(modesAsked[0].start).toBe(1);
		});

		test("warns and asks again when the mode isn't available yet", async () => {
			const { io, modesAsked, warnings } = scriptedIo([0, 0], MODELS, TOOL_FACTS, [2, 0]);

			expect(await pick(configWith(["openai"]), io)).toMatchObject({ result: "picked", choice: { mode: "api-key" } });
			expect(modesAsked).toHaveLength(2);
			expect(warnings[0]).toBe("Agent SDK isn't available yet, so pick another run mode");
		});

		test.each([
			["Quit", 3, "cancelled"],
			["Ctrl+C", undefined, "interrupted"],
		])("ends by %s", async (_key, row, result) => {
			const { io, asked } = scriptedIo([], MODELS, TOOL_FACTS, [row]);

			expect(await pick(configWith(["openai"]), io)).toEqual({ result });
			expect(asked).toEqual([]);
		});

		test("warns with each provider's reason and asks again when none can play", async () => {
			const { io, asked, modesAsked, warnings } = scriptedIo([], MODELS, TOOL_FACTS, [0, 3]);

			expect(await pick(configWith([]), io)).toEqual({ result: "cancelled" });
			expect(asked).toEqual([]);
			expect(modesAsked).toHaveLength(2);
			expect(warnings).toEqual([expect.stringMatching(/^No provider can play in API key, so pick another run mode or Quit\. No API key for anthropic\..*No API key for openai\..*No API key for google\./) as unknown]);
		});

		test("offers only the providers that have the mode", async () => {
			const plan: CallModeSupport = {
				ready: () => ({ ok: true }),
				listModels: () => Promise.resolve(MODELS),
				model: () => ({ ok: false, error: "unused" }),
				runner: () => ({ ok: false, error: "unused" }),
			};
			const { io, asked, modesAsked } = scriptedIo([0, 0], MODELS, TOOL_FACTS, [1]);

			io.providers = io.providers.map((provider) => provider.name === "openai" ? { ...provider, modes: { ...provider.modes, subscription: plan } } : provider);

			expect(await pick(configWith(["anthropic", "openai"]), io)).toMatchObject({ result: "picked", choice: { mode: "subscription", provider: "openai" } });
			expect(modesAsked[0].labels[1]).toBe("Subscription token");
			expect(asked.map(({ title }) => title)).toEqual(["openai model", "Effort"]);
		});

		test("keeps a listed model that OpenRouter doesn't know, and offers the efforts its list gives", async () => {
			const listed: ModelInfo = { id: "opus", name: "Opus", efforts: ["provider-default", "high"] };
			const sdk: ModeSupport = {
				ready: () => ({ ok: true }),
				listModels: () => Promise.resolve({ ok: true, models: [listed] }),
				runner: () => ({ ok: false, error: "unused" }),
			};
			const { io, asked } = scriptedIo([0, 1], MODELS, TOOL_FACTS, [2]);

			io.providers = io.providers.map((provider) => provider.name === "anthropic" ? { ...provider, modes: { ...provider.modes, "agent-sdk": sdk } } : provider);

			expect(await pick(configWith(["anthropic"]), io)).toMatchObject({ result: "picked", choice: { mode: "agent-sdk", provider: "anthropic", id: "opus", effort: "high" } });
			expect(asked.map(({ labels }) => labels)).toEqual([["Opus (opus)"], ["provider-default", "high"]]);
		});

		test("asks before signing in, with the sign-in row, even for one provider", async () => {
			const { io, asked } = scriptedIo([0, 1, 0, 0], MODELS, TOOL_FACTS, [1]);
			const signIns = withPlan(io, false);

			expect(await pick(configWith([]), io)).toMatchObject({ result: "picked", choice: { mode: "subscription", provider: "openai" } });
			expect(asked[0]).toEqual({ title: "Provider", labels: ["Continue with ChatGPT"], start: 0, back: 1 });
			expect(signIns).toEqual(["openai false"]);
		});

		test("skips the menu for one signed-in provider, and still signs in for a fresh token", async () => {
			const { io, asked } = scriptedIo([0, 0], MODELS, TOOL_FACTS, [1]);
			const signIns = withPlan(io, true);

			expect(await pick(configWith([]), io)).toMatchObject({ result: "picked", choice: { mode: "subscription" } });
			expect(asked.map(({ title }) => title)).toEqual(["openai model", "Effort"]);
			expect(signIns).toEqual(["openai false"]);
		});

		test("asks whether to keep the sign-in before the browser opens, starting on No with no answer saved", async () => {
			const { io, asked } = scriptedIo([0, 0, 0, 0], MODELS, TOOL_FACTS, [1]);
			const signIns = withPlan(io, false);

			expect(await pick({ ...configWith([]), keepPlanSignIn: "" }, io)).toMatchObject({ result: "picked", choice: { mode: "subscription" } });
			expect(asked[1]).toEqual({ title: "Keep me signed in on this computer?", labels: ["Yes, keep me signed in", "No, sign in on each start"], start: 1, back: 2 });
			expect(signIns).toEqual(["openai true"]);
		});

		test("goes back from the keep question to the Provider menu, and signs in only once asked again", async () => {
			const { io, asked } = scriptedIo([0, "esc", 0, 0, 0, 0], MODELS, TOOL_FACTS, [1]);
			const signIns = withPlan(io, false);

			expect(await pick({ ...configWith([]), keepPlanSignIn: "" }, io)).toMatchObject({ result: "picked", choice: { mode: "subscription" } });
			expect(asked.map(({ title }) => title)).toEqual(["Provider", "Keep me signed in on this computer?", "Provider", "Keep me signed in on this computer?", "openai model", "Effort"]);
			expect(signIns).toEqual(["openai true"]);
		});

		test("asks again each time the browser opens, starting on the saved answer, which the user can change", async () => {
			const { io, asked } = scriptedIo([0, 1, 0, 0], MODELS, TOOL_FACTS, [1]);
			const signIns = withPlan(io, false);

			await pick({ ...configWith([]), keepPlanSignIn: true }, io);
			expect(asked[1]).toMatchObject({ title: "Keep me signed in on this computer?", start: 0 });
			expect(signIns).toEqual(["openai false"]);
		});

		test("asks a signed-in plan only while no answer is saved", async () => {
			const { io, asked } = scriptedIo([1, 0, 0], MODELS, TOOL_FACTS, [1]);
			const signIns = withPlan(io, true);

			await pick({ ...configWith([]), keepPlanSignIn: "" }, io);
			expect(asked.map(({ title }) => title)).toEqual(["Keep me signed in on this computer?", "openai model", "Effort"]);
			expect(signIns).toEqual(["openai false"]);
		});

		test("stops on Ctrl+C at the question, and doesn't sign in", async () => {
			const { io } = scriptedIo([0, undefined], MODELS, TOOL_FACTS, [1]);
			const signIns = withPlan(io, false);

			expect(await pick({ ...configWith([]), keepPlanSignIn: "" }, io)).toEqual({ result: "interrupted" });
			expect(signIns).toEqual([]);
		});

		test("asks what now when the sign-in fails, leaves its warning to the control layer, and doesn't offer the saved model", async () => {
			const saved: ModelSetting = { mode: "subscription", provider: "openai", id: "model-a", effort: "", price: NO_PRICE };
			const { io, asked, warnings } = scriptedIo([0, 1, 2], MODELS, TOOL_FACTS, [1]);

			withPlan(io, false, { ok: false });

			expect(await pick(configWith([], saved), io)).toEqual({ result: "cancelled" });
			expect(warnings).toEqual([]);
			expect(asked[2]).toEqual({ title: "What now?", labels: ["Try again", "Pick another run mode", "Quit"], start: 0 });
		});

		test("shows no prices on a plan, with no warning", async () => {
			const priced: FactsResult = { ok: true, facts: { "openai/model-a": { ...TOOLS, pricing: { prompt: "0.000002", completion: "0.00001" } }, "openai/model-b": TOOLS } };
			const saved: ModelSetting = { mode: "subscription", provider: "openai", id: "model-a", effort: "", price: { ...NO_PRICE, input: 2, output: 10 } };
			const { io, asked, warnings } = scriptedIo([0, 0], MODELS, priced, [1]);

			withPlan(io, true);

			expect(await pick(configWith([], saved), io)).toMatchObject({ result: "picked", choice: { id: "model-a" } });
			expect(asked[0].labels).toEqual(["Model A (model-a)", "model-b"]);
			expect(warnings).toEqual([]);
		});

		test("keeps the saved model on a plan", async () => {
			const saved: ModelSetting = { mode: "subscription", provider: "openai", id: "model-a", effort: "", price: { ...NO_PRICE, input: 2, output: 10 } };
			const { io } = scriptedIo([2], { ok: false, error: "offline" }, TOOL_FACTS, [1]);

			withPlan(io, true);
			io.providers = io.providers.map((provider) => provider.name === "openai" ? { ...provider, modes: { ...provider.modes, subscription: { ...provider.modes.subscription as CallModeSupport, listModels: () => Promise.resolve({ ok: false as const, error: "offline" }) } } } : provider);

			expect(await pick(configWith([], saved), io)).toEqual({ result: "kept", choice: { mode: "subscription", provider: "openai", id: "model-a", effort: "" } });
		});
	});

	describe("effort", () => {
		test("offers the model's levels, and names the default", async () => {
			const reasoning = { supported_efforts: ["high", "low"], default_effort: "high" };
			const facts: FactsResult = { ok: true, facts: { "openai/model-a": { ...TOOLS, reasoning } } };
			const { io, asked } = scriptedIo([0, 2], MODELS, facts);

			expect(await pick(configWith(["openai"]), io)).toMatchObject({ choice: { effort: "high" } });
			expect(asked[1].labels).toEqual(["provider-default (high)", "low", "high"]);
		});

		test("starts on the first level when the saved one isn't offered", async () => {
			const saved: ModelSetting = { mode: "api-key", provider: "openai", id: "model-a", effort: "minimal", price: NO_PRICE };
			const facts: FactsResult = { ok: true, facts: { "openai/model-a": { ...TOOLS, reasoning: { supported_efforts: ["low"] } } } };
			const { io, asked } = scriptedIo([0, 0], MODELS, facts);

			expect(await pick(configWith(["openai"], saved), io)).toMatchObject({ choice: { effort: "provider-default" } });
			expect(asked[1].start).toBe(0);
		});
	});

	describe("tool support", () => {
		test("offers only the models that call tools", async () => {
			const facts: FactsResult = { ok: true, facts: { "openai/model-b": TOOLS, "openai/model-a": { supported_parameters: [] } } };
			const { io, asked } = scriptedIo([0, 0], MODELS, facts);

			expect(await pick(configWith(["openai"]), io)).toMatchObject({ choice: { id: "model-b" } });
			expect(asked[0].labels).toEqual(["model-b, no price"]);
		});

		test("offers every model when OpenRouter's list can't be read", async () => {
			const { io, asked } = scriptedIo([0, 0], MODELS, { ok: false, error: "offline" });

			await pick(configWith(["openai"]), io);

			expect(asked[0].labels).toHaveLength(2);
		});

		test("asks what to do when no model calls tools", async () => {
			const { io, asked, warnings } = scriptedIo([2], MODELS, { ok: true, facts: {} });

			expect(await pick(configWith(["openai"]), io)).toEqual({ result: "cancelled" });
			expect(warnings).toEqual(["openai listed no models that call tools"]);
			expect(asked[0].title).toBe("What now?");
		});
	});

	describe("after a failed list", () => {
		const REFUSED: ListResult = { ok: false, error: "openai answered the model list with 401: invalid x-api-key" };
		const SAVED: ModelSetting = { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE };

		test("warns, then asks, starting on trying again", async () => {
			const { io, asked, warnings } = scriptedIo([3], REFUSED);

			await pick(configWith(["openai"], SAVED), io);

			expect(warnings).toEqual(["openai answered the model list with 401: invalid x-api-key"]);
			expect(asked).toEqual([{ title: "What now?", labels: ["Try again", "Pick another run mode", "Use model-a (openai, API key)", "Quit"], start: 0 }]);
		});

		test("uses the saved model in the run mode it was picked in", async () => {
			const onPlan: ModelSetting = { ...SAVED, mode: "subscription" };
			const { io, asked } = scriptedIo([2], REFUSED);

			withPlan(io, true);

			expect(await pick(configWith(["openai"], onPlan), io)).toEqual({ result: "kept", choice: { mode: "subscription", provider: "openai", id: "model-a", effort: "" } });
			expect(asked[0].labels[2]).toBe("Use model-a (openai, Subscription token)");
		});

		test("leaves out the saved model when its own run mode can't play", async () => {
			const { io, asked } = scriptedIo([2], REFUSED);

			withPlan(io, false);

			expect(await pick(configWith(["openai"], { ...SAVED, mode: "subscription" }), io)).toEqual({ result: "cancelled" });
			expect(asked[0].labels).toEqual(["Try again", "Pick another run mode", "Quit"]);
		});

		test("uses the saved model only when the user picks it", async () => {
			const { io } = scriptedIo([2], REFUSED);

			expect(await pick(configWith(["openai"], SAVED), io)).toEqual({ result: "kept", choice: { mode: "api-key", provider: "openai", id: "model-a", effort: "" } });
		});

		test("tries the list again", async () => {
			const { io, listed } = scriptedIo([0, 1, 0], [REFUSED, MODELS]);

			expect(await pick(configWith(["openai"], SAVED), io)).toMatchObject({ result: "picked", choice: { id: "model-b" } });
			expect(listed).toHaveLength(2);
		});

		test("picks another provider in the same run mode when several have a key", async () => {
			const { io, asked, modesAsked, listed } = scriptedIo([1, 0, 0, 0, 0], [REFUSED, MODELS]);

			expect(await pick(configWith(["anthropic", "openai"], SAVED), io)).toMatchObject({ result: "picked", choice: { mode: "api-key", provider: "anthropic" } });
			expect(asked[1].labels[0]).toBe("Pick another provider");
			expect(modesAsked).toHaveLength(1);
			expect(listed).toEqual(["openai openai-key", "anthropic anthropic-key"]);
		});

		test("goes back to the Run mode menu", async () => {
			const { io, modesAsked, listed } = scriptedIo([1, 0, 0], [REFUSED, MODELS]);

			expect(await pick(configWith(["openai"], SAVED), io)).toMatchObject({ result: "picked", choice: { id: "model-a" } });
			expect(modesAsked).toHaveLength(2);
			expect(listed).toHaveLength(2);
		});

		test("leaves out the saved model when it can't play", async () => {
			const { io, asked } = scriptedIo([2], REFUSED);

			expect(await pick(configWith(["openai"]), io)).toEqual({ result: "cancelled" });
			expect(asked[0].labels).toEqual(["Try again", "Pick another run mode", "Quit"]);
		});

		test("is interrupted by Ctrl+C", async () => {
			const { io } = scriptedIo([undefined], REFUSED);

			expect(await pick(configWith(["openai"], SAVED), io)).toEqual({ result: "interrupted" });
		});

		test("offers and keeps the choice the pick started from, not the saved model", async () => {
			const from: SetupChoice = { mode: "api-key", provider: "openai", id: "model-b", effort: "low" };
			const { io, asked } = scriptedIo([2], REFUSED);

			expect(await pick(configWith(["openai"], SAVED), io, { from })).toEqual({ result: "kept", choice: from });
			expect(asked[0].labels).toEqual(["Try again", "Pick another run mode", "Use model-b (openai, API key)", "Quit"]);
		});

		test("ends with Back in place of Quit, which Esc chooses", async () => {
			const { io, asked } = scriptedIo([3], REFUSED);

			expect(await pick(configWith(["openai"], SAVED), io, { leave: "back" })).toEqual({ result: "cancelled" });
			expect(asked[0]).toMatchObject({ labels: ["Try again", "Pick another run mode", "Use model-a (openai, API key)", "Back"], back: 3 });
		});

		test("names an empty list", async () => {
			const { io, warnings } = scriptedIo([2], { ok: true, models: [] });

			await pick(configWith(["google"]), io);

			expect(warnings).toEqual(["google listed no models that call tools"]);
		});
	});

	test.each([
		["provider", [undefined]],
		["model", [0, undefined]],
		["effort", [0, 0, undefined]],
	])("is interrupted by Ctrl+C at the %s menu", async (_menu, rows) => {
		const { io } = scriptedIo(rows);

		expect(await pick(configWith(["anthropic", "openai"]), io)).toEqual({ result: "interrupted" });
	});
});

// An Agent SDK mode for anthropic that can play on a plan login, which records
// the sign-in the picker tells it to use.
function withPlanLogin(io: PickerIo, plan: Ready): SignInChoice[] {
	const used: SignInChoice[] = [];
	const sdk: ModeSupport = {
		ready: () => ({ ok: true }),
		planLogin: { label: "Claude plan", check: () => Promise.resolve(plan), use: (choice) => used.push(choice) },
		listModels: () => Promise.resolve({ ok: true, models: [{ id: "opus", name: "Opus", efforts: ["provider-default"] }] }),
		runner: () => ({ ok: false, error: "unused" }),
	};

	io.providers = io.providers.map((provider) => provider.name === "anthropic" ? { ...provider, modes: { ...provider.modes, "agent-sdk": sdk } } : provider);

	return used;
}

const PLAN_READY: Ready = { ok: true };

const NO_PLAN: Ready = { ok: false, reason: "No Claude plan is logged in" };

describe("the Sign-in menu", () => {
	test("asks for the plan or the key when both are ready, and tells the mode which", async () => {
		const { io, asked, debugs } = scriptedIo([1, 0, 0], MODELS, TOOL_FACTS, [2]);
		const used = withPlanLogin(io, PLAN_READY);

		expect(await pick(configWith(["anthropic"]), io)).toMatchObject({ result: "picked", choice: { mode: "agent-sdk", id: "opus", signIn: "api-key" } });
		expect(asked[0]).toEqual({ title: "Sign-in", labels: ["Claude plan", "API key"], start: 0, back: 2 });
		expect(used).toEqual(["api-key"]);
		expect(debugs).toEqual([]);
	});

	test("asks again when Esc goes back from the model menu", async () => {
		const { io, asked } = scriptedIo([1, "esc", 0, 0, 0], MODELS, TOOL_FACTS, [2]);

		withPlanLogin(io, PLAN_READY);

		expect(await pick(configWith(["anthropic"]), io)).toMatchObject({ result: "picked", choice: { signIn: "plan" } });
		expect(asked.map(({ title }) => title)).toEqual(["Sign-in", "anthropic model", "Sign-in", "anthropic model", "Effort"]);
	});

	test("goes back to the Run mode menu on Esc, past the Provider menu the picker skipped", async () => {
		const { io, modesAsked } = scriptedIo(["esc", 1, 0, 0], MODELS, TOOL_FACTS, [2, 2]);

		withPlanLogin(io, PLAN_READY);

		expect(await pick(configWith(["anthropic"]), io)).toMatchObject({ result: "picked", choice: { signIn: "api-key" } });
		expect(modesAsked.map(({ start }) => start)).toEqual([0, 2]);
	});

	test("uses the plan with no menu when the provider has no key", async () => {
		const { io, asked, debugs } = scriptedIo([0, 0], MODELS, TOOL_FACTS, [2]);
		const used = withPlanLogin(io, PLAN_READY);

		expect(await pick(configWith([]), io)).toMatchObject({ choice: { signIn: "plan" } });
		expect(asked.map(({ title }) => title)).toEqual(["anthropic model", "Effort"]);
		expect(used).toEqual(["plan"]);
		expect(debugs).toEqual([expect.stringMatching(/^sign_in_skipped: Skipped the Sign-in menu: No API key for anthropic/)]);
	});

	test("uses the key with no menu when no plan is logged in", async () => {
		const { io, debugs } = scriptedIo([0, 0], MODELS, TOOL_FACTS, [2]);
		const used = withPlanLogin(io, NO_PLAN);

		await pick(configWith(["anthropic"]), io);

		expect(used).toEqual(["api-key"]);
		expect(debugs).toEqual(["sign_in_skipped: Skipped the Sign-in menu: No Claude plan is logged in"]);
	});

	test("warns with both reasons when neither is ready, and asks what now", async () => {
		const { io, asked, warnings } = scriptedIo([undefined], MODELS, TOOL_FACTS, [2]);
		const used = withPlanLogin(io, NO_PLAN);

		expect(await pick(configWith([]), io)).toEqual({ result: "interrupted" });
		expect(warnings[0]).toMatch(/^anthropic can't sign in\. No Claude plan is logged in\. No API key for anthropic/);
		expect(asked[0].title).toBe("What now?");
		expect(used).toEqual([]);
	});

	test("Ctrl+C in the menu interrupts the pick", async () => {
		const { io } = scriptedIo([undefined], MODELS, TOOL_FACTS, [2]);
		const used = withPlanLogin(io, PLAN_READY);

		expect(await pick(configWith(["anthropic"]), io)).toEqual({ result: "interrupted" });
		expect(used).toEqual([]);
	});
});

describe("savedModelWarning", () => {
	test("says nothing when the saved model can play", () => {
		expect(savedModelWarning(configWith(["openai"], { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE }), "x.yaml", realProviders())).toBeUndefined();
	});

	test("warns when no model is picked", () => {
		expect(savedModelWarning(configWith(["openai"], { mode: "api-key", provider: "openai", id: "", effort: "", price: NO_PRICE }), "x.yaml", realProviders())).toMatch(/^No model is picked/);
		expect(savedModelWarning(configWith(["openai"]), "x.yaml", realProviders())).toMatch(/^No model is picked/);
	});

	test("warns when the model's provider has no key", () => {
		expect(savedModelWarning(configWith(["anthropic"], { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE }), "x.yaml", realProviders()))
			.toMatch(/^openai model-a can't play in API key mode: No API key for openai/);
	});

	test("checks the saved run mode, not API key mode", () => {
		expect(savedModelWarning(configWith(["openai"], { mode: "subscription", provider: "openai", id: "model-a", effort: "", price: NO_PRICE }), "x.yaml", realProviders()))
			.toMatch(/^openai model-a can't play in Subscription token mode/);
	});
});
