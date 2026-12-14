// @vitest-environment happy-dom
// Tests for key-field.ts.

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { BridgeRequest } from "../src/bridge.js";
import { type KeyField, keyField } from "../src/key-field.js";

let field: KeyField;
let request: ReturnType<typeof vi.fn<BridgeRequest>>;
let onSet: ReturnType<typeof vi.fn<() => Promise<void>>>;
// The key each provider holds, and the answer to a POST.
let keys: Record<string, string>;
let posted: () => Response;

beforeEach(() => {
	keys = { openai: "sk-saved", google: "" };
	posted = () => Response.json({});
	request = vi.fn<BridgeRequest>((path, init) => {
		if (init?.method === "POST") {
			return Promise.resolve(posted());
		}

		return Promise.resolve(Response.json({ key: keys[new URLSearchParams(path.split("?")[1]).get("provider")!] }));
	});
	onSet = vi.fn<() => Promise<void>>(() => Promise.resolve());
	field = keyField(document, request, onSet);
	document.body.replaceChildren(field.wrap);
});

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

const input = (): HTMLInputElement => field.wrap.querySelector("input")!;

const toggle = (): HTMLButtonElement => field.wrap.querySelector("button")!;

const slashShows = (): boolean => field.wrap.querySelector("line")!.style.display !== "none";

const error = (): string => field.wrap.querySelector(".field-error")!.textContent;

const posts = (): unknown[] => request.mock.calls.filter(([, init]) => init?.method === "POST").map(([, init]) => JSON.parse(init?.body as string) as unknown);

const reads = (): string[] => request.mock.calls.filter(([, init]) => init === undefined).map(([path]) => path);

const showKey = async (provider: "openai" | "google" = "openai"): Promise<void> => {
	field.show(provider);
	await settle();
};

const type = (text: string): void => {
	input().value = text;
	input().dispatchEvent(new Event("change"));
};

describe("keyField", () => {
	test("stays hidden and masked until a provider shows it", () => {
		expect(field.wrap.hidden).toBe(true);
		expect(field.wrap.querySelector(".question")!.textContent).toBe("API key");
		expect(input().type).toBe("password");
	});

	test("fills the provider's key, masked, and is off while it reads", async () => {
		field.show("openai");

		expect(field.wrap.hidden).toBe(false);
		expect(input().disabled).toBe(true);

		await settle();

		expect(reads()).toEqual(["/api-key?provider=openai"]);
		expect(input().value).toBe("sk-saved");
		expect(input().type).toBe("password");
		expect(input().disabled).toBe(false);
	});

	test("the eye button shows the key, then masks it again", async () => {
		await showKey();

		expect(toggle().title).toBe("Show the API key");
		expect(toggle().getAttribute("aria-pressed")).toBe("false");
		expect(slashShows()).toBe(false);

		toggle().click();

		expect(input().type).toBe("text");
		expect(toggle().getAttribute("aria-label")).toBe("Hide the API key");
		expect(toggle().getAttribute("aria-pressed")).toBe("true");
		expect(slashShows()).toBe(true);

		toggle().click();

		expect(input().type).toBe("password");
	});

	test("reads the key again only when the provider changes, or after it hides", async () => {
		await showKey();
		field.show("openai");
		await showKey("google");

		expect(input().value).toBe("");

		field.show(undefined);

		expect(field.wrap.hidden).toBe(true);

		await showKey("google");

		expect(reads()).toEqual(["/api-key?provider=openai", "/api-key?provider=google", "/api-key?provider=google"]);
	});

	test("masks a shown key and reads it again after a reset", async () => {
		await showKey();
		toggle().click();
		field.reset();
		await showKey();

		expect(input().type).toBe("password");
		expect(reads()).toHaveLength(2);
	});

	test("drops a key read for a provider no longer shown", async () => {
		const late = Promise.withResolvers<Response>();

		request.mockImplementationOnce(() => late.promise);
		field.show("openai");
		await showKey("google");
		late.resolve(Response.json({ key: "sk-saved" }));
		await settle();

		expect(input().value).toBe("");
	});

	test("says why the key couldn't be read, and lets one be typed", async () => {
		request.mockImplementationOnce(() => Promise.resolve(new Response("", { status: 500 })));
		await showKey();

		expect(error()).toBe("The bridge answered 500 to GET /api-key?provider=openai");
		expect(input().value).toBe("");
		expect(input().disabled).toBe(false);
	});

	test("sends a changed key, trimmed, once the focus leaves, then tells the form", async () => {
		await showKey();
		type(" sk-new ");
		await settle();

		expect(posts()).toEqual([{ provider: "openai", key: "sk-new" }]);
		expect(onSet).toHaveBeenCalledOnce();
		expect(await field.apply()).toBe(true);
		expect(posts()).toHaveLength(1);
	});

	test("sends nothing for a key that didn't change, or while hidden", async () => {
		await showKey();
		type("sk-saved");
		await settle();
		input().value = "sk-other";
		field.show(undefined);

		expect(await field.apply()).toBe(true);
		expect(posts()).toEqual([]);
	});

	test("sends the key on Enter, in place of submitting", async () => {
		await showKey();
		input().value = "sk-new";

		const enter = new KeyboardEvent("keydown", { key: "Enter", cancelable: true });

		input().dispatchEvent(enter);
		input().dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
		await settle();

		expect(enter.defaultPrevented).toBe(true);
		expect(posts()).toEqual([{ provider: "openai", key: "sk-new" }]);
	});

	test("shows a refusal, and keeps the key unsent so the next apply tries again", async () => {
		posted = () => Response.json({ errors: ["The API key for openai is empty"] }, { status: 400 });
		await showKey();
		type("");

		expect(await field.apply()).toBe(false);
		expect(error()).toBe("The API key for openai is empty");
		expect(onSet).not.toHaveBeenCalled();

		field.clearError();

		expect(error()).toBe("");
		expect(posts()).toHaveLength(2);
	});

	test("shows the list's error apart from its own, so neither hides the other", async () => {
		posted = () => Response.json({ errors: ["The API key for openai is empty"] }, { status: 400 });
		await showKey();
		field.setListError("openai refused the key");
		type("");
		await settle();

		const shown = [...field.wrap.querySelectorAll(".field-error")].map((found) => found.textContent);

		expect(shown).toEqual(["The API key for openai is empty", "openai refused the key"]);

		field.setListError("");

		expect(field.wrap.querySelectorAll(".field-error")[1].textContent).toBe("");
	});
});
