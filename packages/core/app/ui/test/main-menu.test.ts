// @vitest-environment happy-dom

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { BridgeRequest } from "../src/bridge.js";
import { showMainMenu } from "../src/main-menu.js";
import { sessionStatus } from "../../../bridge/test/control/session-status.js";

let root: HTMLElement;

beforeEach(() => {
	document.body.innerHTML = "<section></section>";
	root = document.querySelector("section")!;
});

// A request function that answers each call with the response.
const answering = (response: () => Response) => vi.fn<BridgeRequest>(() => Promise.resolve(response()));

const button = (label: string): HTMLButtonElement => [...root.querySelectorAll("button")].find((found) => found.textContent === label)!;

// A quit that the app takes.
const quitting = () => vi.fn(() => Promise.resolve<string[]>([]));

const refusal = (): string => root.querySelector(".refusal")!.textContent;

// Each button's label, and the reason on each one that is off.
const shown = (): string[] => [...root.querySelectorAll("button")].map((found) => found.disabled ? `${found.textContent} (off: ${found.title})` : found.textContent);

describe("showMainMenu", () => {
	test("keeps every button off until the first status", () => {
		showMainMenu(root, answering(() => new Response("{}")), quitting());

		expect(shown()).toEqual(["Built-in agent (off: )", "MCP (off: )", "Quit (off: )"]);
	});

	test("turns the connection buttons on or off by the connect action, with its reason", () => {
		const update = showMainMenu(root, answering(() => new Response("{}")), quitting());

		update(sessionStatus({ connection: "none", phase: "idle" }));

		expect(shown()).toEqual(["Built-in agent", "MCP", "Quit"]);

		update(sessionStatus({ connection: "none", phase: "idle", setup: "checking" }));

		expect(shown()).toEqual(["Built-in agent (off: A setup is being checked)", "MCP (off: A setup is being checked)", "Quit"]);
	});

	test("posts the chosen connection", async () => {
		const request = answering(() => new Response("{}"));
		const update = showMainMenu(root, request, quitting());

		update(sessionStatus({ connection: "none", phase: "idle" }));
		button("MCP").click();

		await vi.waitFor(() => expect(request).toHaveBeenCalledWith("/connection", expect.objectContaining({ method: "POST", body: JSON.stringify({ kind: "mcp" }) })));

		button("Built-in agent").click();

		await vi.waitFor(() => expect(request).toHaveBeenLastCalledWith("/connection", expect.objectContaining({ body: JSON.stringify({ kind: "agent" }) })));
		expect(refusal()).toBe("");
	});

	test("shows the errors of a refused choice until the next status", async () => {
		const update = showMainMenu(root, answering(() => Response.json({ errors: ["A sign-in waits"] }, { status: 400 })), quitting());

		update(sessionStatus({ connection: "none", phase: "idle" }));
		button("Built-in agent").click();

		await vi.waitFor(() => expect(refusal()).toBe("A sign-in waits"));

		update(sessionStatus({ connection: "none", phase: "idle" }));

		expect(refusal()).toBe("");
	});

	test("turns Quit on or off by the quit action, with its reason", () => {
		const update = showMainMenu(root, answering(() => new Response("{}")), quitting());

		update(sessionStatus({ session: "quitting", connection: "none", phase: "idle" }));

		expect(button("Quit").disabled).toBe(true);
		expect(button("Quit").title).toBe("The bridge is quitting");
	});

	test("asks the app to quit, and shows the error of an ask it didn't take", async () => {
		const quit = vi.fn(() => Promise.resolve(["Couldn't quit: no app"]));
		const update = showMainMenu(root, answering(() => new Response("{}")), quit);

		update(sessionStatus({ connection: "none", phase: "idle" }));
		button("Quit").click();

		await vi.waitFor(() => expect(refusal()).toBe("Couldn't quit: no app"));
		expect(quit).toHaveBeenCalledOnce();
	});
});
