// @vitest-environment happy-dom
// Tests for run-buttons.ts.

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { BridgeRequest } from "../src/bridge.js";
import { showRunButtons } from "../src/run-buttons.js";
import { runStatus } from "../../../bridge/test/control/run-status.js";

let root: HTMLElement;

beforeEach(() => {
	document.body.innerHTML = "<div></div>";
	root = document.querySelector("div")!;
});

// A request function that answers each call with the response.
const answering = (response: () => Response) => vi.fn<BridgeRequest>(() => Promise.resolve(response()));

const button = (label: string): HTMLButtonElement => [...root.querySelectorAll("button")].find((found) => found.textContent === label)!;

const refusal = (): string => root.querySelector(".refusal")!.textContent;

// Each button's label, and the reason on each one that is off.
const shown = (): string[] => [...root.querySelectorAll("button")].map((found) => found.disabled ? `${found.textContent} (off: ${found.title})` : found.textContent);

describe("showRunButtons", () => {
	test("keeps every button off until the first status", () => {
		showRunButtons(root, answering(() => new Response("{}")));

		expect([...root.querySelectorAll("button")].every((found) => found.disabled)).toBe(true);
	});

	test("turns on the buttons that act, and gives each other one its reason", () => {
		const update = showRunButtons(root, answering(() => new Response("{}")));

		update(runStatus({ phase: "running" }));

		expect(shown()).toEqual(["Start (off: A run plays)", "Pause", "Resume (off: The run isn't paused)", "Stop"]);

		update(runStatus({ phase: "idle" }));

		expect(shown()).toEqual(["Start", "Pause (off: No run plays)", "Resume (off: No run plays)", "Stop (off: No run plays)"]);
	});

	test("posts the button's call", async () => {
		const request = answering(() => new Response("{}"));
		const update = showRunButtons(root, request);

		update(runStatus({ phase: "paused" }));
		button("Resume").click();

		await vi.waitFor(() => expect(request).toHaveBeenCalledWith("/resume", { method: "POST" }));
		expect(refusal()).toBe("");
	});

	test("shows the errors of a refused call until the next status", async () => {
		const update = showRunButtons(root, answering(() => Response.json({ errors: ["A run plays"] }, { status: 400 })));

		update(runStatus({ phase: "idle" }));
		button("Start").click();

		await vi.waitFor(() => expect(refusal()).toBe("A run plays"));

		update(runStatus({ phase: "running" }));

		expect(refusal()).toBe("");
	});

	test("keeps its buttons across status events", () => {
		const update = showRunButtons(root, answering(() => new Response("{}")));
		const start = button("Start");

		update(runStatus({ phase: "idle" }));
		update(runStatus({ phase: "running" }));

		expect(button("Start")).toBe(start);
	});
});
