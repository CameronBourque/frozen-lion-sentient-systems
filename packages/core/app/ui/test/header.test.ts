// @vitest-environment happy-dom

import { beforeEach, describe, expect, test } from "vitest";
import { showHeader } from "../src/header.js";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { limitsWith, sessionStatus } from "../../../bridge/test/control/session-status.js";

let list: HTMLElement;
let links: HTMLElement;

beforeEach(() => {
	document.body.innerHTML = "<dl></dl><ul></ul>";
	list = document.querySelector("dl")!;
	links = document.querySelector("ul")!;
});

function show(status: SessionStatus): void {
	showHeader({ fields: list, links }, status);
}

function lines(): string[] {
	return [...links.children].map((line) => line.textContent ?? "");
}

const WAIT = { player: 1, playerName: "Dido", reason: "The openai model call failed: Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" };
const AT = new Date(WAIT.nextCall).toLocaleTimeString();

// Each field as its label and value, with "reached" after a reached limit.
function fields(): string[] {
	return [...list.children].map((field) => {
		const text = `${field.querySelector("dt")?.textContent}: ${field.querySelector("dd")?.textContent}`;

		return field.classList.contains("reached") ? `${text} (reached)` : text;
	});
}

describe("showHeader", () => {
	test("shows the model, the phase, the turn, and the counts with no limit", () => {
		show(sessionStatus({ limits: limitsWith({}, { turnsPerSession: 3, tokensPerSession: 41200 }) }));

		expect(fields()).toEqual(["Model: model-a", "Phase: running", "Turn: 42", "Turns: 3", "Tokens: 41,200"]);
	});

	test("shows each count over its limit, and the cost in dollars", () => {
		show(sessionStatus({ limits: limitsWith({ turnsPerSession: 10, tokensPerSession: 2000000, costPerSession: 5 }, { turnsPerSession: 3, tokensPerSession: 41200, costPerSession: 0.375 }) }));

		expect(fields().slice(3)).toEqual(["Turns: 3 / 10", "Tokens: 41,200 / 2,000,000", "Cost: $0.38 / $5.00"]);
	});

	test("marks a reached limit and no other field", () => {
		show(sessionStatus({ limits: limitsWith({ turnsPerSession: 3, tokensPerSession: 40000 }, { turnsPerSession: 3, tokensPerSession: 100 }) }));

		expect(fields()).toEqual(["Model: model-a", "Phase: running", "Turn: 42", "Turns: 3 / 3 (reached)", "Tokens: 100 / 40,000"]);
	});

	test("keeps the turn's place before a turn signal names one", () => {
		show(sessionStatus({ turn: undefined }));

		expect(fields()[2]).toBe("Turn: none yet");
	});

	test("replaces the fields on each status, so a part the status drops leaves", () => {
		show(sessionStatus({ limits: limitsWith({ costPerSession: 5 }) }));
		show(sessionStatus({ phase: "idle", setup: "checking" }));

		expect(fields()).toEqual(["Model: model-a", "Phase: checking setup", "Turn: 42", "Turns: 0", "Tokens: 0"]);
	});

	test("shows only the turn with MCP, and the game's line while it is down", () => {
		show(sessionStatus({ connection: "mcp", phase: "idle" }));

		expect(fields()).toEqual(["Turn: 42"]);
		expect(lines()).toEqual([]);

		show(sessionStatus({ connection: "mcp", phase: "idle", game: "disconnected", turn: undefined }));

		expect(fields()).toEqual(["Turn: none yet"]);
		expect(lines()).toEqual(["Can't reach the game. The bridge connects again once the game is running."]);
	});

	test("shows the game's line and then the model's when both are down, and none once both answer", () => {
		show(sessionStatus({ game: "disconnected", modelWaits: [WAIT] }));

		expect(lines()).toEqual([
			"Can't reach the game. The bridge connects again once the game is running.",
			`Dido: The openai model call failed: Overloaded. Calling again at ${AT}.`,
		]);

		show(sessionStatus());

		expect(lines()).toEqual([]);
	});

	test("says a paused run's model call waits for Resume", () => {
		show(sessionStatus({ phase: "paused", modelWaits: [WAIT] }));

		expect(lines()).toEqual([`Dido: The openai model call failed: Overloaded. Calling again after Resume, at ${AT} at the earliest.`]);
	});

	test("keeps the lines when a status doesn't change them, so a screen reader doesn't read them again", () => {
		show(sessionStatus({ modelWaits: [WAIT] }));

		const line = links.firstElementChild;

		show(sessionStatus({ modelWaits: [WAIT], turn: 43 }));

		expect(links.firstElementChild).toBe(line);
	});

	test("keeps an agent's line while another agent's comes, changes, and goes", () => {
		const other = { ...WAIT, player: 0, playerName: "Gorgo" };

		show(sessionStatus({ modelWaits: [WAIT] }));

		const line = links.firstElementChild;

		show(sessionStatus({ modelWaits: [other, WAIT] }));

		expect(lines().map((text) => text?.split(":")[0])).toEqual(["Gorgo", "Dido"]);
		expect(links.children[1]).toBe(line);

		show(sessionStatus({ modelWaits: [{ ...other, reason: "Rate limited." }, WAIT] }));

		expect(lines()[0]).toBe(`Gorgo: Rate limited. Calling again at ${AT}.`);
		expect(links.children[1]).toBe(line);

		show(sessionStatus({ modelWaits: [WAIT] }));

		expect([...links.children]).toEqual([line]);
	});

	test("drops one of two lines that read the same", () => {
		show(sessionStatus({ modelWaits: [WAIT, { ...WAIT, player: 2 }] }));

		expect(lines()).toHaveLength(2);

		show(sessionStatus({ modelWaits: [WAIT] }));

		expect(lines()).toHaveLength(1);
	});

	test("writes the model's reason as text, not markup", () => {
		show(sessionStatus({ modelWaits: [{ ...WAIT, reason: "<b>Overloaded</b>" }] }));

		expect(lines()).toEqual([`Dido: <b>Overloaded</b>. Calling again at ${AT}.`]);
		expect(links.querySelector("b")).toBeNull();
	});

	test("writes text, not markup, so a model's name can't add elements", () => {
		show(sessionStatus({ model: { provider: "openai", id: "<b>model</b>", effort: "", priced: true } }));

		expect(fields()[0]).toBe("Model: <b>model</b>");
		expect(list.querySelector("b")).toBeNull();
	});
});
