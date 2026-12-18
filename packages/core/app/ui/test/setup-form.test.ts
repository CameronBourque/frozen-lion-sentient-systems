// @vitest-environment happy-dom

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { NO_PRICE } from "../../../bridge/src/config.js";
import type { ModelOptions, RunModeOption } from "../../../bridge/src/model/setup.js";
import type { BridgeRequest } from "../src/bridge.js";
import { type SetupForm, setupForm } from "../src/setup-form.js";
import { sessionStatus } from "../../../bridge/test/control/session-status.js";

const MODES: RunModeOption[] = [
	{
		mode: "api-key",
		label: "API key",
		providers: [
			{ name: "openai", ready: { ok: true } },
			{ name: "google", ready: { ok: false, reason: "google has no API key" } },
		],
	},
	{ mode: "subscription", label: "Subscription token", providers: [{ name: "openai", ready: { ok: true } }] },
	{ mode: "agent-sdk", label: "Agent SDK", providers: [{ name: "anthropic", ready: { ok: true } }] },
];

const MODELS: ModelOptions = {
	ok: true,
	models: [
		{ id: "gpt-5", label: "gpt-5 ($1.25 in, $10 out)", price: NO_PRICE, efforts: [{ effort: "low", label: "Low" }, { effort: "high", label: "High" }] },
		{ id: "gpt-5-mini", label: "gpt-5-mini", price: NO_PRICE, efforts: [{ effort: "low", label: "Low" }], warning: "OpenRouter lists no price for gpt-5-mini" },
	],
	warnings: [],
};

const NOTHING_SAVED = { mode: "api-key", provider: "", id: "", effort: "" };

let form: SetupForm;
let root: HTMLElement;
let feed: HTMLElement;
let opener: HTMLButtonElement;
let request: ReturnType<typeof vi.fn<BridgeRequest>>;
// The answer to each path, without its query, by the request.
let answers: Record<string, (init?: RequestInit) => Response | Promise<Response>>;

beforeEach(() => {
	answers = {
		"/setup-options": () => Response.json(MODES),
		"/models": () => Response.json(MODELS),
		"/setup": () => Response.json({}),
		"/api-key": (init) => init?.method === "POST" ? Response.json({}) : Response.json({ key: "sk-saved" }),
		"/saved-setup": () => Response.json(NOTHING_SAVED),
		"/sign-in": () => Response.json({}),
		"/keep-sign-in": (init) => init?.method === "POST" ? Response.json({}) : Response.json({ keep: false }),
	};
	request = vi.fn<BridgeRequest>(async (path, init) => answers[path.split("?")[0]](init));
	document.body.innerHTML = "";
	feed = document.createElement("main");
	root = document.createElement("section");
	opener = document.createElement("button");
	document.body.append(opener, feed, root);
	form = setupForm(root, feed, request);
});

// Lets the reads' answers reach the form.
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

// sessionStatus applies a setup unless a test says otherwise.
const NO_SETUP: Partial<SessionStatus> = { setup: "none", mode: undefined, model: undefined };

const show = (changes: Partial<SessionStatus> = {}): void => form.setStatus(sessionStatus({ phase: "idle", ...changes }));

const openForm = async (changes: Partial<SessionStatus> = NO_SETUP): Promise<void> => {
	show(changes);
	opener.focus();
	form.open();
	await settle();
};

const select = (name: string): HTMLSelectElement => root.querySelector(`select[name="${name}"]`)!;

const options = (name: string): string[] => [...select(name).options].map((option) => option.textContent);

const pick = async (name: string, value: string): Promise<void> => {
	select(name).value = value;
	select(name).dispatchEvent(new Event("change"));
	await settle();
};

const radio = (mode: string): HTMLInputElement => root.querySelector(`input[value="${mode}"]`)!;

const button = (label: string): HTMLButtonElement => [...root.querySelectorAll("button")].find((found) => found.textContent === label)!;

const errorOf = (name: string): string => select(name).parentElement!.querySelector(".field-error")!.textContent;

const noteOf = (name: string): string => select(name).parentElement!.querySelector(".field-note")!.textContent;

// The errors under the key field that say something.
const keyErrors = (): string[] => [...keyInput().closest("label")!.querySelectorAll(".field-error")].map((found) => found.textContent).filter((text) => text !== "");

const keyInput = (): HTMLInputElement => root.querySelector('input[name="apiKey"]')!;

const refusal = (): string => root.querySelector(".refusal")!.textContent;

const paths = (): string[] => request.mock.calls.map(([path]) => path);

const posted = (): unknown[] => request.mock.calls.filter(([, init]) => init?.method === "POST").map(([, init]) => JSON.parse(init?.body as string) as unknown);

const APPLIED: Partial<SessionStatus> = { mode: "api-key", model: { provider: "openai", id: "gpt-5", effort: "high", priced: true } };

describe("setupForm", () => {
	test("stays hidden until it opens", () => {
		expect(root.hidden).toBe(true);
		expect(root.querySelector("h2")!.textContent).toBe("Set up the built-in agent");
	});

	test("opens over the feed on the applied setup, with its models read", async () => {
		await openForm(APPLIED);

		expect(root.hidden).toBe(false);
		expect(feed.inert).toBe(true);
		expect(paths()).toEqual(["/api-key?provider=openai", "/setup-options", "/models?mode=api-key&provider=openai"]);
		expect(radio("api-key").checked).toBe(true);
		expect(document.activeElement).toBe(radio("api-key"));
		expect(select("provider").value).toBe("openai");
		expect(options("model")).toEqual(["Pick a model", "gpt-5 ($1.25 in, $10 out)", "gpt-5-mini"]);
		expect(select("model").value).toBe("gpt-5");
		expect(options("effort")).toEqual(["Pick an effort", "Low", "High"]);
		expect(select("effort").value).toBe("high");
		expect(button("Save").disabled).toBe(false);
	});

	test("starts on the saved setup when none is applied", async () => {
		answers["/saved-setup"] = () => Response.json({ mode: "api-key", provider: "openai", id: "gpt-5", effort: "low" });
		await openForm();

		expect(paths()).toEqual(["/setup-options", "/saved-setup", "/models?mode=api-key&provider=openai", "/api-key?provider=openai"]);
		expect(select("provider").value).toBe("openai");
		expect(select("model").value).toBe("gpt-5");
		expect(select("effort").value).toBe("low");
	});

	test("starts blank when the saved setup can't be read", async () => {
		answers["/saved-setup"] = () => new Response("", { status: 500 });
		await openForm();

		expect(radio("api-key").checked).toBe(true);
		expect(select("provider").value).toBe("");
	});

	test("turns off a run mode with no providers", async () => {
		answers["/setup-options"] = () => Response.json([MODES[0], { ...MODES[2], providers: [] }]);
		await openForm();

		expect(radio("agent-sdk").disabled).toBe(true);
		expect(radio("agent-sdk").parentElement!.title).toBe("No provider plays in this mode yet");
		expect(radio("api-key").disabled).toBe(false);
		expect(radio("api-key").parentElement!.title).toBe("");
	});

	test("starts blank with no setup, with the provider field off until the modes are read", () => {
		show(NO_SETUP);
		answers["/setup-options"] = () => new Promise(() => {});
		form.open();

		expect(select("provider").disabled).toBe(true);
		expect(options("provider")).toEqual(["Reading the run modes"]);
		expect(document.activeElement).toBe(root);
	});

	test("asks for a valid key before the model and effort, and reads no models", async () => {
		await openForm();
		await pick("provider", "google");

		expect(noteOf("provider")).toBe("");
		expect(select("model").disabled).toBe(true);
		expect(options("model")).toEqual(["Set a valid API key first"]);
		expect(select("effort").title).toBe("Set a valid API key first");
		expect(paths()).toEqual(["/setup-options", "/saved-setup", "/api-key?provider=google"]);
	});

	test("hides a plan mode's provider that can't play, turns the mode off, and notes why", async () => {
		answers["/setup-options"] = () => Response.json([MODES[0], { ...MODES[1], providers: [{ name: "google", ready: { ok: false, reason: "google has no plan" } }] }]);
		await openForm({ mode: "subscription", model: { provider: "google", id: "gemini-3", effort: "low", priced: false } });

		expect(options("provider")).toEqual(["Pick a provider"]);
		expect(noteOf("provider")).toBe("google has no plan");
		expect(radio("subscription").disabled).toBe(true);
		expect(radio("subscription").parentElement!.title).toBe("google has no plan");
		expect(options("model")).toEqual(["Pick a provider first"]);
		expect(keyInput().closest("label")!.hidden).toBe(true);
	});

	test("shows the reason, not a blank field, for a model kept while the provider isn't ready", async () => {
		answers["/setup-options"] = () => Response.json([MODES[0], { ...MODES[1], providers: [{ name: "google", ready: { ok: false, reason: "google has no plan" } }] }]);
		await openForm({ mode: "api-key", model: { provider: "google", id: "gemini-3", effort: "low", priced: true } });

		expect(select("model").value).toBe("");
		expect(select("model").selectedOptions[0].textContent).toBe("Set a valid API key first");
		expect(select("effort").selectedOptions[0].textContent).toBe("Set a valid API key first");
	});

	test("fills the effort from the chosen model, and notes its warning", async () => {
		await openForm();
		await pick("provider", "openai");
		await pick("model", "gpt-5-mini");

		expect(options("effort")).toEqual(["Pick an effort", "Low"]);
		expect(noteOf("model")).toBe("OpenRouter lists no price for gpt-5-mini");
		expect(button("Save").title).toBe("Pick an effort");

		await pick("effort", "low");

		expect(button("Save").disabled).toBe(false);
	});

	test("a run mode that doesn't hold the provider drops it", async () => {
		await openForm(APPLIED);
		radio("agent-sdk").click();
		await settle();

		expect(options("provider")).toEqual(["Pick a provider", "anthropic"]);
		expect(select("provider").value).toBe("");
		expect(select("model").disabled).toBe(true);
	});

	test("a run mode that holds the provider reads its models in that mode", async () => {
		await openForm(APPLIED);
		radio("subscription").click();
		await settle();

		expect(paths().at(-1)).toBe("/models?mode=subscription&provider=openai");
		expect(select("model").value).toBe("gpt-5");
	});

	test("puts the list's error under the key, and asks for a valid key", async () => {
		answers["/models"] = () => Response.json({ ok: false, error: "openai refused the key", warnings: ["OpenRouter's list failed"] });
		await openForm(APPLIED);

		expect(keyErrors()).toEqual(["openai refused the key"]);
		expect(options("model")).toEqual(["Set a valid API key first"]);
		expect(noteOf("model")).toBe("OpenRouter's list failed");
		expect(button("Save").title).toBe("Set a valid API key first");
	});

	test("shows the list's error on the model field in a plan mode", async () => {
		answers["/models"] = () => new Response("", { status: 500 });
		await openForm({ ...APPLIED, mode: "subscription" });

		expect(options("model")).toEqual(["The bridge answered 500 to GET /models?mode=subscription&provider=openai"]);
		expect(keyErrors()).toEqual([]);
	});

	test("drops a list that comes after the provider changed", async () => {
		const late = Promise.withResolvers<Response>();

		answers["/models"] = () => late.promise;
		await openForm(APPLIED);
		await pick("provider", "google");
		late.resolve(Response.json(MODELS));
		await settle();

		expect(options("model")).toEqual(["Set a valid API key first"]);
	});

	test("shows why the run modes couldn't be read", async () => {
		answers["/setup-options"] = () => Promise.reject(new TypeError("Failed to fetch"));
		await openForm();

		expect(refusal()).toBe("Can't reach the bridge: Failed to fetch");
	});

	test("drops the run modes when the form closed first", async () => {
		const late = Promise.withResolvers<Response>();

		answers["/setup-options"] = () => late.promise;
		await openForm();
		button("Cancel").click();
		late.resolve(Response.json(MODES));
		await settle();

		expect(root.querySelectorAll("input[type=radio]")).toHaveLength(0);
	});

	test("saves the choice, then closes and gives the focus back", async () => {
		await openForm(APPLIED);
		await pick("effort", "low");
		root.querySelector("form")!.requestSubmit();
		await settle();

		expect(posted()).toEqual([{ mode: "api-key", provider: "openai", id: "gpt-5", effort: "low", save: true }]);
		expect(root.hidden).toBe(true);
		expect(feed.inert).toBe(false);
		expect(document.activeElement).toBe(opener);
	});

	test("posts nothing while Save is off", async () => {
		await openForm();
		root.querySelector("form")!.requestSubmit();
		await settle();

		expect(posted()).toEqual([]);
	});

	test("shows each refusal on its field, and the others under the fields", async () => {
		answers["/setup"] = () => Response.json({ errors: ["openai lists no model gpt-5 that calls tools", "No effort is picked", "Sign in first"], problems: { id: "openai lists no model gpt-5 that calls tools", effort: "No effort is picked", signIn: "Sign in first" } }, { status: 400 });
		await openForm(APPLIED);
		root.querySelector("form")!.requestSubmit();
		await settle();

		expect(root.hidden).toBe(false);
		expect(errorOf("model")).toBe("openai lists no model gpt-5 that calls tools");
		expect(errorOf("effort")).toBe("No effort is picked");
		expect(errorOf("provider")).toBe("");
		expect(refusal()).toBe("Sign in first");

		await pick("effort", "low");

		expect(errorOf("model")).toBe("");
	});

	test("chooses the plan login or the API key, and sends the choice", async () => {
		const sdk = { mode: "agent-sdk", label: "Agent SDK", providers: [{ name: "anthropic", ready: { ok: true }, planLogin: "Claude plan" }] };

		const keys = { ...MODES[0], providers: [...MODES[0].providers, { name: "anthropic", ready: { ok: false, reason: "anthropic has no API key" } }] };

		answers["/setup-options"] = () => Response.json([keys, MODES[1], sdk]);
		answers["/sign-in-options"] = () => Response.json([{ choice: "plan", label: "Claude plan", ready: { ok: true } }, { choice: "api-key", label: "API key", ready: { ok: false, reason: "anthropic has no API key" } }]);
		await openForm();

		expect(select("login").closest("label")!.hidden).toBe(true);

		radio("agent-sdk").click();
		await settle();
		await pick("provider", "anthropic");

		expect(select("login").closest("label")!.hidden).toBe(false);
		expect(options("login")).toEqual(["Pick a sign-in", "Claude plan", "API key"]);
		expect(select("login").value).toBe("plan");
		expect(paths()).toContain("/models?mode=agent-sdk&provider=anthropic&signIn=plan");

		await pick("login", "api-key");

		expect(keyInput().closest("label")!.hidden).toBe(false);
		expect(options("model")).toEqual(["Set a valid API key first"]);

		await pick("login", "plan");
		await pick("model", "gpt-5");
		await pick("effort", "high");
		root.querySelector("form")!.requestSubmit();
		await settle();

		expect(posted().at(-1)).toEqual({ mode: "agent-sdk", provider: "anthropic", id: "gpt-5", effort: "high", signIn: "plan", save: true });
	});

	test("shows a sign-in read that failed in the sign-in field", async () => {
		const sdk = { mode: "agent-sdk", label: "Agent SDK", providers: [{ name: "anthropic", ready: { ok: true }, planLogin: "Claude plan" }] };

		answers["/setup-options"] = () => Response.json([MODES[0], sdk]);
		answers["/sign-in-options"] = () => new Response("", { status: 500 });
		await openForm({ mode: "agent-sdk", model: { provider: "anthropic", id: "opus", effort: "high", priced: false } });

		expect(options("login")).toEqual(["The bridge answered 500 to GET /sign-in-options?mode=agent-sdk&provider=anthropic"]);
		expect(options("model")).toEqual(["The bridge answered 500 to GET /sign-in-options?mode=agent-sdk&provider=anthropic"]);
	});

	test("shows the API key only in API key mode", async () => {
		await openForm(APPLIED);

		expect(keyInput().closest("label")!.hidden).toBe(false);
		expect(keyInput().value).toBe("sk-saved");

		radio("subscription").click();
		await settle();

		expect(keyInput().closest("label")!.hidden).toBe(true);
	});

	test("a new key reads the provider's readiness and its models again", async () => {
		await openForm();
		await pick("provider", "google");
		answers["/setup-options"] = () => Response.json([{ ...MODES[0], providers: [{ name: "google", ready: { ok: true } }] }, MODES[1], MODES[2]]);
		keyInput().value = "google-key";
		keyInput().dispatchEvent(new Event("change"));
		await settle();
		await settle();

		expect(paths().slice(-3)).toEqual(["/api-key", "/setup-options", "/models?mode=api-key&provider=google"]);
		expect(select("model").disabled).toBe(false);
		expect(noteOf("provider")).toBe("");
	});

	test("Save sends a changed key before the setup", async () => {
		await openForm(APPLIED);
		keyInput().value = "sk-new";
		root.querySelector("form")!.requestSubmit();
		await settle();
		await settle();

		expect(posted()).toEqual([{ provider: "openai", key: "sk-new" }, { mode: "api-key", provider: "openai", id: "gpt-5", effort: "high", save: true }]);
	});

	test("Save stops at a refused key", async () => {
		answers["/api-key"] = (init) => init?.method === "POST" ? Response.json({ errors: ["The API key for openai is empty"] }, { status: 400 }) : Response.json({ key: "sk-saved" });
		await openForm(APPLIED);
		keyInput().value = " ";
		root.querySelector("form")!.requestSubmit();
		await settle();

		expect(posted()).toEqual([{ provider: "openai", key: "" }]);
		expect(root.hidden).toBe(false);
	});

	test("drops the new key's run modes when the form closed first", async () => {
		const late = Promise.withResolvers<Response>();

		await openForm(APPLIED);
		answers["/setup-options"] = () => late.promise;
		keyInput().value = "sk-new";
		keyInput().dispatchEvent(new Event("change"));
		await settle();
		button("Cancel").click();
		late.resolve(Response.json([]));
		await settle();

		expect(paths().at(-1)).toBe("/setup-options");
	});

	test("says why the run modes couldn't be read after a new key", async () => {
		await openForm(APPLIED);
		answers["/setup-options"] = () => new Response("", { status: 503 });
		keyInput().value = "sk-new";
		keyInput().dispatchEvent(new Event("change"));
		await settle();
		await settle();

		expect(refusal()).toBe("The bridge answered 503 to GET /setup-options");
	});

	test("Cancel and Esc close the form with nothing posted", async () => {
		await openForm(APPLIED);
		button("Cancel").click();

		expect(root.hidden).toBe(true);

		form.open();
		root.querySelector("form")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
		root.querySelector("form")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

		expect(root.hidden).toBe(true);
		expect(posted()).toEqual([]);
	});

	test("turns Save off with the setup action's reason, and keeps the fields", async () => {
		await openForm(APPLIED);
		await pick("effort", "low");
		show({ ...APPLIED, phase: "running" });

		expect(button("Save").disabled).toBe(true);
		expect(button("Save").title).toBe("A run plays");
		expect(select("effort").value).toBe("low");
	});

	test("closes when the connection isn't the built-in agent", async () => {
		await openForm(APPLIED);
		show({ connection: "mcp" });

		expect(root.hidden).toBe(true);
	});

	test("Save is off before the first status", () => {
		form.open();

		expect(button("Save").title).toBe("The bridge hasn't sent its status yet");
	});

	describe("sign-in", () => {
		const NOT_SIGNED_IN = { name: "openai" as const, ready: { ok: false as const, reason: "Not signed in to a ChatGPT plan" }, signIn: "Continue with ChatGPT" };
		const PLAN: Partial<SessionStatus> = { mode: "subscription", model: { provider: "openai", id: "gpt-5", effort: "high", priced: false } };

		const signInRow = (): HTMLElement => button("Continue with ChatGPT").closest(".field")!;

		beforeEach(() => {
			answers["/setup-options"] = () => Response.json([MODES[0], { ...MODES[1], providers: [NOT_SIGNED_IN] }]);
		});

		test("shows the sign-in in place of the provider's note, and asks for it before the models", async () => {
			await openForm(PLAN);

			expect(signInRow().hidden).toBe(false);
			expect(keyInput().closest("label")!.hidden).toBe(true);
			expect(noteOf("provider")).toBe("");
			expect(options("model")).toEqual(["Sign in first"]);
			expect(paths()).toEqual(["/setup-options", "/keep-sign-in"]);
		});

		test("reads the run modes and the models once a sign-in that waited ends", async () => {
			await openForm(PLAN);
			button("Continue with ChatGPT").click();
			show({ ...PLAN, signIn: { state: "waiting" } });
			answers["/setup-options"] = () => Response.json(MODES.map((mode) => mode.mode === "subscription" ? { ...mode, providers: [{ ...NOT_SIGNED_IN, ready: { ok: true } }] } : mode));
			show({ ...PLAN, signIn: { state: "none" } });
			await settle();

			expect(posted()).toEqual([{ provider: "openai" }]);
			expect(paths().slice(-2)).toEqual(["/setup-options", "/models?mode=subscription&provider=openai"]);
			expect(select("model").value).toBe("gpt-5");
			expect(button("Sign in again")).toBeDefined();
		});

		test("reads nothing again when a status that didn't wait comes", async () => {
			await openForm(PLAN);

			const before = paths().length;

			show({ ...PLAN, signIn: { state: "none" } });
			await settle();

			expect(paths()).toHaveLength(before);
		});
	});
});
