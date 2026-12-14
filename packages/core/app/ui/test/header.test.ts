// @vitest-environment happy-dom
// Tests for header.ts.

import { beforeEach, describe, expect, test } from "vitest";
import { showHeader } from "../src/header.js";
import { limitsWith, runStatus } from "../../../bridge/test/control/run-status.js";

let list: HTMLElement;

beforeEach(() => {
	document.body.innerHTML = "<dl></dl>";
	list = document.querySelector("dl")!;
});

// Each field as its label and value, with "reached" after a reached limit.
function fields(): string[] {
	return [...list.children].map((field) => {
		const text = `${field.querySelector("dt")?.textContent}: ${field.querySelector("dd")?.textContent}`;

		return field.classList.contains("reached") ? `${text} (reached)` : text;
	});
}

describe("showHeader", () => {
	test("shows the model, the phase, the turn, and the counts with no limit", () => {
		showHeader(list, runStatus({ limits: limitsWith({}, { turnsPerSession: 3, tokensPerSession: 41200 }) }));

		expect(fields()).toEqual(["Model: model-a", "Phase: running", "Turn: 42", "Turns: 3", "Tokens: 41,200"]);
	});

	test("shows each count over its limit, and the cost in dollars", () => {
		showHeader(list, runStatus({ limits: limitsWith({ turnsPerSession: 10, tokensPerSession: 2000000, costPerSession: 5 }, { turnsPerSession: 3, tokensPerSession: 41200, costPerSession: 0.375 }) }));

		expect(fields().slice(3)).toEqual(["Turns: 3 / 10", "Tokens: 41,200 / 2,000,000", "Cost: $0.38 / $5.00"]);
	});

	test("marks a reached limit and no other field", () => {
		showHeader(list, runStatus({ limits: limitsWith({ turnsPerSession: 3, tokensPerSession: 40000 }, { turnsPerSession: 3, tokensPerSession: 100 }) }));

		expect(fields()).toEqual(["Model: model-a", "Phase: running", "Turn: 42", "Turns: 3 / 3 (reached)", "Tokens: 100 / 40,000"]);
	});

	test("keeps the turn's place before a turn signal names one", () => {
		showHeader(list, runStatus({ turn: undefined }));

		expect(fields()[2]).toBe("Turn: none yet");
	});

	test("replaces the fields on each status, so a part the status drops leaves", () => {
		showHeader(list, runStatus({ limits: limitsWith({ costPerSession: 5 }) }));
		showHeader(list, runStatus({ phase: "idle", setup: "checking" }));

		expect(fields()).toEqual(["Model: model-a", "Phase: checking setup", "Turn: 42", "Turns: 0", "Tokens: 0"]);
	});

	test("shows only the turn and the game link with MCP", () => {
		showHeader(list, runStatus({ connection: "mcp", phase: "idle", game: "connected" }));

		expect(fields()).toEqual(["Turn: 42", "Game: connected"]);

		showHeader(list, runStatus({ connection: "mcp", phase: "idle", game: "disconnected", turn: undefined }));

		expect(fields()).toEqual(["Turn: none yet", "Game: not connected"]);
	});

	test("writes text, not markup, so a model's name can't add elements", () => {
		showHeader(list, runStatus({ model: { provider: "openai", id: "<b>model</b>", effort: "", priced: true } }));

		expect(fields()[0]).toBe("Model: <b>model</b>");
		expect(list.querySelector("b")).toBeNull();
	});
});
