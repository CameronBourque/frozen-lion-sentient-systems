// @vitest-environment happy-dom
// Tests for limits-frame.ts.

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { LimitsStatus } from "../../../bridge/src/control/limits.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import type { BridgeRequest } from "../src/bridge.js";
import { limitsFrame } from "../src/limits-frame.js";
import type { SidebarFrame } from "../src/sidebar.js";
import { limitsWith, runStatus } from "../../../bridge/test/control/run-status.js";

let frame: SidebarFrame;
let root: HTMLElement;
let request: ReturnType<typeof vi.fn<BridgeRequest>>;
let answer: () => Response;

beforeEach(() => {
	answer = () => new Response("{}");
	request = vi.fn<BridgeRequest>(() => Promise.resolve(answer()));
	frame = limitsFrame(document, request);
	document.body.innerHTML = "";
	root = document.createElement("section");
	root.append(...frame.body);
	document.body.append(root);
});

// Each limit's label and value, and its mark when it has one.
const shown = (): string[] => [...root.querySelectorAll("dt")].map((term) => {
	const detail = term.nextElementSibling!;
	const mark = detail.querySelector(".override");

	return `${term.textContent}: ${detail.firstChild!.textContent}${mark === null ? "" : ` (${mark.textContent})`}`;
});

const show = (limits: LimitsStatus, changes: Partial<RunStatus> = {}): void => frame.setStatus(runStatus({ phase: "idle", limits, ...changes }));

const button = (label: string): HTMLButtonElement => [...root.querySelectorAll("button")].find((found) => found.textContent === label)!;

const field = (name: string): HTMLInputElement => root.querySelector(`input[name="${name}"]`)!;

const errorOf = (name: string): string => field(name).nextElementSibling!.textContent;

const form = (): HTMLFormElement => root.querySelector("form")!;

const refusals = (): string[] => [...root.querySelectorAll(".refusal")].map((found) => found.textContent).filter((text) => text !== "");

// Each body the frame posted, by its path.
const posted = (): [string, unknown][] => request.mock.calls.map(([path, init]) => [path, JSON.parse(init?.body as string)]);

// Lets a post's answer reach the frame.
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

const LIMITS = limitsWith({ turnsPerSession: 8, tokensPerTurn: 200000, costPerSession: 5 }, { turnsPerSession: 5, costPerSession: 0.38 });

describe("limitsFrame", () => {
	test("lists no limit until the first status, with Change limits off", () => {
		expect(frame.title).toBe("Limits");
		expect(shown()).toEqual([]);
		expect(button("Change limits").disabled).toBe(true);
	});

	test("lists each limit with its value, and a session limit's count against it", () => {
		show(LIMITS);

		expect(shown()).toEqual([
			"Turns per session: 5 of 8",
			"Tokens per turn: 200,000",
			"Tokens per session: no limit",
			"Cost per turn: no limit",
			"Cost per session: $0.38 of $5.00",
		]);
	});

	test("leaves out the cost limits while the applied model has no price, or none is applied", () => {
		const priceless = ["Turns per session: 5 of 8", "Tokens per turn: 200,000", "Tokens per session: no limit"];

		show(LIMITS, { model: { provider: "openai", id: "model-a", effort: "", priced: false } });

		expect(shown()).toEqual(priceless);

		button("Change limits").click();

		expect(field("costPerTurn").parentElement!.hidden).toBe(true);
		expect(field("tokensPerTurn").parentElement!.hidden).toBe(false);

		show(LIMITS, { model: undefined });

		expect(shown()).toEqual(priceless);

		show(LIMITS);

		expect(shown()).toHaveLength(5);
		expect(field("costPerTurn").parentElement!.hidden).toBe(false);
	});

	test("marks each limit set for this session, and drops a mark the status drops", () => {
		show(limitsWith({ turnsPerSession: 3 }, {}, ["turnsPerSession"]));

		expect(shown()[0]).toBe("Turns per session: 0 of 3 (set for this session)");

		show(limitsWith({ turnsPerSession: 3 }));

		expect(shown()[0]).toBe("Turns per session: 0 of 3");
		expect(button("Reset to default")).toBeUndefined();
	});

	test("turns Change limits on and off by the limits action", () => {
		show(LIMITS);

		expect(button("Change limits").disabled).toBe(false);

		show(LIMITS, { connection: "mcp" });

		expect(button("Change limits").disabled).toBe(true);
		expect(button("Change limits").title).toBe("The MCP client plays the turns");
	});

	test("removes an override with Reset to default, and shows why the bridge refused one", async () => {
		show(limitsWith({ turnsPerSession: 3 }, {}, ["turnsPerSession"]));
		button("Reset to default").click();
		await settle();

		expect(posted()).toEqual([["/use-config-value", { name: "turnsPerSession" }]]);

		answer = () => Response.json({ errors: ["The MCP client plays the turns"] }, { status: 409 });
		button("Reset to default").click();
		await settle();

		expect(refusals()).toEqual(["The MCP client plays the turns"]);
	});
});

describe("Change limits", () => {
	beforeEach(() => {
		show(LIMITS);
		button("Change limits").click();
	});

	test("opens a field for each limit, labeled with its question, at a value that keeps the limit", () => {
		expect(form().hidden).toBe(false);
		expect(root.querySelector("dl")!.hidden).toBe(true);
		expect([...root.querySelectorAll(".question")].map((label) => label.textContent)).toEqual(["Turns to play from now", "Tokens per turn", "Tokens to spend from now", "Cost per turn in US dollars", "US dollars to spend from now"]);
		expect([...root.querySelectorAll("input")].map((input) => input.value)).toEqual(["3", "200,000", "", "", "$4.62"]);
		expect(document.activeElement).toBe(field("turnsPerSession"));
	});

	test("sets only the changed fields for this session, then closes", async () => {
		field("turnsPerSession").value = "1";
		field("tokensPerSession").value = "50,000";
		button("Use for this session").click();
		await settle();

		expect(posted()).toEqual([["/limits", { turnsPerSession: 1, tokensPerSession: 50000, save: false }]]);
		expect(form().hidden).toBe(true);
		expect(document.activeElement).toBe(button("Change limits"));
	});

	test("saves the changed fields to the config file", async () => {
		field("costPerTurn").value = "$0.50";
		button("Save as default").click();
		await settle();

		expect(posted()).toEqual([["/limits", { costPerTurn: 0.5, save: true }]]);
	});

	test("sets no limit for a field left blank", async () => {
		field("tokensPerTurn").value = " ";
		button("Use for this session").click();
		await settle();

		expect(posted()).toEqual([["/limits", { tokensPerTurn: -1, save: false }]]);
	});

	test("closes with no call when no field changed, on Cancel, and on Esc", async () => {
		button("Use for this session").click();
		await settle();

		expect(form().hidden).toBe(true);

		button("Change limits").click();
		field("turnsPerSession").value = "1";
		button("Cancel").click();

		expect(form().hidden).toBe(true);

		button("Change limits").click();
		field("turnsPerSession").dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));

		expect(form().hidden).toBe(false);

		field("turnsPerSession").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

		expect(form().hidden).toBe(true);
		expect(request).not.toHaveBeenCalled();
	});

	test("refuses text that isn't a number under its field, with no call", async () => {
		field("turnsPerSession").value = "ten";
		button("Use for this session").click();
		await settle();

		expect(errorOf("turnsPerSession")).toBe("Leave it blank for no limit, or write a whole number above 0.");
		expect(form().hidden).toBe(false);
		expect(request).not.toHaveBeenCalled();
	});

	test("shows each refused value's rule under its field, and every other error under the fields", async () => {
		answer = () => Response.json({ errors: ["limits.turnsPerSession: Write -1 for no limit, or a whole number above 0, with no quotes", "limits.costPerTurn: Write -1 for no limit, or a dollar amount above 0, with no quotes", "The run is stopping"] }, { status: 400 });
		field("turnsPerSession").value = "0";
		field("costPerTurn").value = "0";
		button("Use for this session").click();
		await settle();

		expect(errorOf("turnsPerSession")).toBe("Leave it blank for no limit, or write a whole number above 0.");
		expect(errorOf("costPerTurn")).toBe("Leave it blank for no limit, or write a dollar amount above 0.");
		expect(refusals()).toEqual(["The run is stopping"]);
		expect(form().hidden).toBe(false);

		answer = () => new Response("{}");
		field("turnsPerSession").value = "2";
		field("costPerTurn").value = "";
		button("Use for this session").click();
		await settle();

		expect(errorOf("turnsPerSession")).toBe("");
		expect(form().hidden).toBe(true);
	});

	test("keeps what the user typed across a status, and turns the buttons off by the limits action", () => {
		field("turnsPerSession").value = "1";
		show(LIMITS, { connection: "mcp" });

		expect(field("turnsPerSession").value).toBe("1");
		expect(button("Use for this session").disabled).toBe(true);
		expect(button("Save as default").title).toBe("The MCP client plays the turns");
	});

	test("opens again at the values of the latest status", () => {
		button("Cancel").click();
		show(limitsWith({ turnsPerSession: 10 }, { turnsPerSession: 6 }));
		button("Change limits").click();

		expect(field("turnsPerSession").value).toBe("4");
	});
});
