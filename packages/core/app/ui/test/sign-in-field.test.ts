// @vitest-environment happy-dom
// Tests for sign-in-field.ts.

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { BridgeRequest } from "../src/bridge.js";
import type { SignInView } from "../src/setup-fields.js";
import { type SignInField, signInField } from "../src/sign-in-field.js";

const ACTS = { acts: true } as const;
const NOT_SIGNED_IN: SignInView = { provider: "openai", label: "Continue with ChatGPT", signedIn: false };

let field: SignInField;
let request: ReturnType<typeof vi.fn<BridgeRequest>>;
// The saved keep answer, and the answer to a POST.
let keep: () => Response | Promise<Response>;
let posted: () => Response | Promise<Response>;

beforeEach(() => {
	keep = () => Response.json({ keep: true });
	posted = () => Response.json({});
	request = vi.fn<BridgeRequest>(async (_path, init) => init?.method === "POST" ? posted() : keep());
	field = signInField(document, request);
	document.body.replaceChildren(field.wrap);
	field.setStatus({ state: "none" }, ACTS);
});

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

const button = (): HTMLButtonElement => field.wrap.querySelector("button")!;

const checkbox = (): HTMLInputElement => field.wrap.querySelector('input[name="keep"]')!;

const note = (): string => field.wrap.querySelector(".field-note")!.textContent;

const error = (): string => field.wrap.querySelector(".field-error")!.textContent;

const reads = (): number => request.mock.calls.filter(([, init]) => init === undefined).length;

const posts = (): [string, unknown][] => request.mock.calls.filter(([, init]) => init?.method === "POST").map(([path, init]) => [path, JSON.parse(init?.body as string) as unknown]);

// Ticks or clears the checkbox as a click does.
const change = async (checked: boolean): Promise<void> => {
	checkbox().checked = checked;
	checkbox().dispatchEvent(new Event("change"));
	await settle();
};

const showSignIn = async (view: SignInView = NOT_SIGNED_IN): Promise<void> => {
	field.show(view);
	await settle();
};

describe("signInField", () => {
	test("stays hidden until a view shows it", () => {
		expect(field.wrap.hidden).toBe(true);
		expect(reads()).toBe(0);
	});

	test("shows the provider's button and the saved keep answer", async () => {
		await showSignIn();

		expect(field.wrap.hidden).toBe(false);
		expect(button().textContent).toBe("Continue with ChatGPT");
		expect(checkbox().checked).toBe(true);
		expect(checkbox().disabled).toBe(false);
		expect(note()).toBe("");
	});

	test("starts the checkbox off when the keep answer can't be read", async () => {
		keep = () => new Response("", { status: 500 });
		await showSignIn();

		expect(checkbox().checked).toBe(false);
	});

	test("reads the keep answer from its own route", async () => {
		await showSignIn();

		expect(request.mock.calls[0][0]).toBe("/keep-sign-in");
	});

	test("reads the keep answer once until a reset", async () => {
		await showSignIn();
		await showSignIn();

		expect(reads()).toBe(1);

		field.reset();
		await showSignIn();

		expect(reads()).toBe(2);
	});

	test("says the plan is signed in, and offers to sign in again", async () => {
		await showSignIn({ ...NOT_SIGNED_IN, signedIn: true });

		expect(button().textContent).toBe("Sign in again");
		expect(note()).toBe("Signed in");
	});

	test("says a plan that isn't kept is signed in for this session only", async () => {
		keep = () => Response.json({ keep: false });
		await showSignIn({ ...NOT_SIGNED_IN, signedIn: true });

		expect(note()).toBe("Signed in for this session only");

		await change(true);

		expect(note()).toBe("Signed in");
	});

	test("posts the sign-in with the provider alone", async () => {
		await showSignIn();
		button().click();
		await settle();

		expect(posts()).toEqual([["/sign-in", { provider: "openai" }]]);
		expect(error()).toBe("");
	});

	test("saves each change of the checkbox at once, with no sign-in", async () => {
		await showSignIn({ ...NOT_SIGNED_IN, signedIn: true });
		await change(false);
		await change(true);

		expect(posts()).toEqual([["/keep-sign-in", { keep: false }], ["/keep-sign-in", { keep: true }]]);
		expect(checkbox().checked).toBe(true);
		expect(error()).toBe("");
	});

	test("turns the checkbox off while its change posts", async () => {
		let answer: (response: Response) => void = () => undefined;

		posted = () => new Promise((resolve) => {
			answer = resolve;
		});
		await showSignIn();
		await change(false);

		expect(checkbox().disabled).toBe(true);

		answer(Response.json({}));
		await settle();

		expect(checkbox().disabled).toBe(false);
	});

	test("puts the checkbox back and says why when the bridge doesn't take the change", async () => {
		posted = () => Response.json({ errors: ["keep: Expected boolean"] }, { status: 400 });
		await showSignIn();
		await change(false);

		expect(checkbox().checked).toBe(true);
		expect(error()).toBe("keep: Expected boolean");
	});

	test("shows a refusal under the row until the next sign-in or provider", async () => {
		posted = () => Response.json({ errors: ["A run plays"] }, { status: 400 });
		await showSignIn();
		button().click();
		await settle();

		expect(error()).toBe("A run plays");

		await showSignIn({ ...NOT_SIGNED_IN, provider: "anthropic" });

		expect(error()).toBe("");
	});

	test("follows the sign-in action", async () => {
		await showSignIn();
		field.setStatus({ state: "none" }, { acts: false, reason: "A run plays" });

		expect(button().disabled).toBe(true);
		expect(button().title).toBe("A run plays");
	});

	test("says it waits for the browser while the sign-in waits", async () => {
		await showSignIn();
		field.setStatus({ state: "waiting" }, { acts: false, reason: "A sign-in is waiting" });

		expect(note()).toBe("Waiting for the browser. Finish the sign-in there");
		expect(button().disabled).toBe(true);
	});

	test("shows why the provider's last sign-in failed, and not another provider's", async () => {
		await showSignIn();
		field.setStatus({ state: "failed", provider: "openai", error: "The ChatGPT sign-in was cancelled" }, ACTS);

		expect(error()).toBe("The ChatGPT sign-in was cancelled");

		field.setStatus({ state: "failed", provider: "anthropic", error: "No plan" }, ACTS);

		expect(error()).toBe("");
	});

	test("does nothing on a click while hidden", async () => {
		field.show(undefined);
		button().click();
		await settle();

		expect(posts()).toEqual([]);
	});
});
