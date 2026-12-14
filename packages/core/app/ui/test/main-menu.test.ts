// @vitest-environment happy-dom
// Tests for main-menu.ts.

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { BridgeRequest } from "../src/bridge.js";
import { showMainMenu } from "../src/main-menu.js";
import { runStatus } from "../../../bridge/test/control/run-status.js";

let root: HTMLElement;

beforeEach(() => {
	document.body.innerHTML = "<section></section>";
	root = document.querySelector("section")!;
});

// A request function that answers each call with the response.
const answering = (response: () => Response) => vi.fn<BridgeRequest>(() => Promise.resolve(response()));

const button = (label: string): HTMLButtonElement => [...root.querySelectorAll("button")].find((found) => found.textContent === label)!;

const refusal = (): string => root.querySelector(".refusal")!.textContent;

// Each button's label, and the reason on each one that is off.
const shown = (): string[] => [...root.querySelectorAll("button")].map((found) => found.disabled ? `${found.textContent} (off: ${found.title})` : found.textContent);

describe("showMainMenu", () => {
	test("keeps both buttons off until the first status", () => {
		showMainMenu(root, answering(() => new Response("{}")));

		expect(shown()).toEqual(["Built-in agent (off: )", "MCP (off: )"]);
	});

	test("turns both buttons on or off by the connect action, with its reason", () => {
		const update = showMainMenu(root, answering(() => new Response("{}")));

		update(runStatus({ connection: "none", phase: "idle" }));

		expect(shown()).toEqual(["Built-in agent", "MCP"]);

		update(runStatus({ connection: "none", phase: "idle", setup: "checking" }));

		expect(shown()).toEqual(["Built-in agent (off: A setup is being checked)", "MCP (off: A setup is being checked)"]);
	});

	test("posts the chosen connection", async () => {
		const request = answering(() => new Response("{}"));
		const update = showMainMenu(root, request);

		update(runStatus({ connection: "none", phase: "idle" }));
		button("MCP").click();

		await vi.waitFor(() => expect(request).toHaveBeenCalledWith("/connection", expect.objectContaining({ method: "POST", body: JSON.stringify({ kind: "mcp" }) })));

		button("Built-in agent").click();

		await vi.waitFor(() => expect(request).toHaveBeenLastCalledWith("/connection", expect.objectContaining({ body: JSON.stringify({ kind: "agent" }) })));
		expect(refusal()).toBe("");
	});

	test("shows the errors of a refused choice until the next status", async () => {
		const update = showMainMenu(root, answering(() => Response.json({ errors: ["A sign-in waits"] }, { status: 400 })));

		update(runStatus({ connection: "none", phase: "idle" }));
		button("Built-in agent").click();

		await vi.waitFor(() => expect(refusal()).toBe("A sign-in waits"));

		update(runStatus({ connection: "none", phase: "idle" }));

		expect(refusal()).toBe("");
	});
});
