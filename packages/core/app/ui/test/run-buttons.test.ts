// @vitest-environment happy-dom

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { BridgeRequest } from "../src/bridge.js";
import { showRunButtons } from "../src/run-buttons.js";
import { sessionStatus } from "../../../bridge/test/control/session-status.js";

let root: HTMLElement;

beforeEach(() => {
	document.body.innerHTML = "<div></div>";
	root = document.querySelector("div")!;
});

// A request function that answers each call with the response.
const answering = (response: () => Response) => vi.fn<BridgeRequest>(() => Promise.resolve(response()));

// The buttons that show, none while their row hides.
const showing = (): HTMLButtonElement[] => (root.hidden ? [] : [...root.querySelectorAll("button")]);

const button = (label: string): HTMLButtonElement => showing().find((found) => found.textContent === label)!;

const refusal = (): string => root.querySelector(".refusal")!.textContent;

// Each button's label, and the reason on each one that is off.
const shown = (): string[] => showing().map((found) => found.disabled ? `${found.textContent} (off: ${found.title})` : found.textContent);

describe("showRunButtons", () => {
	test("shows the built-in agent's buttons, all off, until the first status", () => {
		showRunButtons(root, answering(() => new Response("{}")));

		expect(shown()).toEqual(["Start (off: )", "Pause (off: )", "Resume (off: )", "Stop (off: )"]);
	});

	test("shows no buttons with MCP, and keeps them hidden at the Main menu, then shows them again with the built-in agent", () => {
		const update = showRunButtons(root, answering(() => new Response("{}")));

		update(sessionStatus({ connection: "mcp", phase: "idle" }));

		expect(shown()).toEqual([]);

		update(sessionStatus({ connection: "none", phase: "idle" }));

		expect(shown()).toEqual([]);

		update(sessionStatus({ connection: "agent", phase: "idle" }));

		expect(shown()).toEqual(["Start", "Pause (off: No run plays)", "Resume (off: No run plays)", "Stop (off: No run plays)"]);
	});

	test("turns on the buttons that act, and gives each other one its reason", () => {
		const update = showRunButtons(root, answering(() => new Response("{}")));

		update(sessionStatus({ phase: "running" }));

		expect(shown()).toEqual(["Start (off: A run plays)", "Pause", "Resume (off: The run isn't paused)", "Stop"]);

		update(sessionStatus({ phase: "idle" }));

		expect(shown()).toEqual(["Start", "Pause (off: No run plays)", "Resume (off: No run plays)", "Stop (off: No run plays)"]);
	});

	test("posts the button's call", async () => {
		const request = answering(() => new Response("{}"));
		const update = showRunButtons(root, request);

		update(sessionStatus({ phase: "paused" }));
		button("Resume").click();

		await vi.waitFor(() => expect(request).toHaveBeenCalledWith("/resume", expect.objectContaining({ method: "POST", body: "{}" })));
		expect(refusal()).toBe("");
	});

	test("posts Stop with the window's reason", async () => {
		const request = answering(() => new Response("{}"));
		const update = showRunButtons(root, request);

		update(sessionStatus({ phase: "running" }));
		button("Stop").click();

		await vi.waitFor(() => expect(request).toHaveBeenCalledWith("/stop", expect.objectContaining({ body: JSON.stringify({ reason: "The window stopped the run" }) })));
	});

	test("shows the errors of a refused call until the next status", async () => {
		const update = showRunButtons(root, answering(() => Response.json({ errors: ["A run plays"] }, { status: 400 })));

		update(sessionStatus({ phase: "idle" }));
		button("Start").click();

		await vi.waitFor(() => expect(refusal()).toBe("A run plays"));

		update(sessionStatus({ phase: "running" }));

		expect(refusal()).toBe("");
	});

	test("keeps its buttons across status events", () => {
		const update = showRunButtons(root, answering(() => new Response("{}")));
		const start = button("Start");

		update(sessionStatus({ phase: "idle" }));
		update(sessionStatus({ phase: "running" }));

		expect(button("Start")).toBe(start);
	});
});
