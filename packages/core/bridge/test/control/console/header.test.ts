// Tests: docs/design/core/bridge-window/console/full-screen/layout.md#header

import { describe, expect, test } from "vitest";
import { HEADER_ROWS, headerRows } from "../../../src/control/console/header.js";
import type { SessionStatus } from "../../../src/control/session-store.js";
import { linkText, summarize } from "../../../src/control/views/status-summary.js";
import { limitsWith, sessionStatus } from "../session-status.js";

const MODEL_WAIT = { player: 1, playerName: "Dido", reason: "The openai model call failed: Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" };

// Each limit set, with 5 turns played, tokens, and a cost.
const SPENDING = limitsWith({ turnsPerSession: 8, tokensPerSession: 2_000_000, costPerSession: 5 }, { turnsPerSession: 5, tokensPerSession: 41_200, costPerSession: 0.38 });

const row = (changes: Partial<SessionStatus>, columns = 200): string => headerRows(summarize(sessionStatus(changes)), columns, HEADER_ROWS)[0].text;

describe("headerRows", () => {
	test("shows the title, the model, the phase, the turn, and each limit as played over the limit", () => {
		expect(row({ limits: SPENDING })).toBe("Sentient Systems   model-a   running   turn 42   5/8 turns   41,200/2,000,000 tokens   $0.38/$5.00");
	});

	test("shows the played amount alone for a limit that isn't set, and no cost with no spend or limit", () => {
		expect(row({})).toBe("Sentient Systems   model-a   running   turn 42   0 turns   0 tokens");
	});

	test("marks a reached limit", () => {
		expect(row({ limits: limitsWith({ turnsPerSession: 8 }, { turnsPerSession: 8 }) })).toBe("Sentient Systems   model-a   running   turn 42   8/8 turns reached   0 tokens");
	});

	test("shows each phase, a setup that is checked, and agents with no model", () => {
		expect(row({ phase: "paused" })).toContain("model-a   paused   turn 42");
		expect(row({ phase: "idle", setup: "checking" })).toContain("model-a   checking setup   turn 42");
		expect(row({ mode: "end-turn-only", model: undefined })).toContain("end turn only   running");
	});

	test("leaves the turn out until a turn signal names one", () => {
		expect(row({ turn: undefined })).toBe("Sentient Systems   model-a   running   0 turns   0 tokens");
	});

	test("shows the turn alone with MCP", () => {
		expect(row({ connection: "mcp", limits: SPENDING })).toBe("Sentient Systems   turn 42");
		expect(row({ connection: "mcp", turn: undefined })).toBe("Sentient Systems");
	});

	test("drops the title, the limits from the right, the turn, and then the model, as the row narrows, and keeps the phase", () => {
		const narrower = [
			"Sentient Systems   model-a   running   turn 42   5/8 turns   41,200/2,000,000 tokens   $0.38/$5.00",
			"model-a   running   turn 42   5/8 turns   41,200/2,000,000 tokens   $0.38/$5.00",
			"model-a   running   turn 42   5/8 turns   41,200/2,000,000 tokens",
			"model-a   running   turn 42   5/8 turns",
			"model-a   running   turn 42",
			"model-a   running",
			"running",
		];

		narrower.forEach((text, index) => {
			expect(row({ limits: SPENDING }, text.length)).toBe(text);
			expect(row({ limits: SPENDING }, text.length - 1)).toBe(narrower[index + 1] ?? "runni…");
		});
	});

	test("keeps a reached limit with the phase", () => {
		expect(row({ limits: limitsWith({ tokensPerSession: 100 }, { tokensPerSession: 100 }) }, 32)).toBe("running   100/100 tokens reached");
	});

	test("drops the title, then the turn, with MCP", () => {
		expect(row({ connection: "mcp" }, 7)).toBe("turn 42");
		expect(row({ connection: "mcp" }, 6)).toBe("");
	});

	test("puts a warning row for each link that is down under the row, the game first, cut to the width", () => {
		const summary = summarize(sessionStatus({ game: "disconnected", modelWaits: [MODEL_WAIT] }));
		const [model] = summary.links.filter(({ link }) => link === "model");

		expect(headerRows(summary, 20, HEADER_ROWS).slice(1)).toEqual([{ text: "Can't reach the gam…", level: "warn" }, { text: "Dido: The openai mo…", level: "warn" }]);
		expect(headerRows(summary, 200, HEADER_ROWS)[2].text).toBe(linkText(model));
	});

	test("takes at most HEADER_ROWS rows, with every link down", () => {
		expect(headerRows(summarize(sessionStatus({ game: "disconnected", modelWaits: [MODEL_WAIT] })), 80, HEADER_ROWS)).toHaveLength(HEADER_ROWS);
		expect(headerRows(summarize(sessionStatus()), 80, HEADER_ROWS)).toHaveLength(1);
	});

	test("gives each agent that waits a row, and counts the ones past the header's height", () => {
		const modelWaits = ["Dido", "Gorgo", "Trajan"].map((playerName, player) => ({ ...MODEL_WAIT, player, playerName }));
		const starts = (status: Partial<SessionStatus>, height: number): string[] => headerRows(summarize(sessionStatus(status)), 200, height).slice(1).map(({ text }) => text.split(":")[0]);

		expect(starts({ modelWaits }, 4)).toEqual(["Dido", "Gorgo", "Trajan"]);
		expect(starts({ modelWaits }, HEADER_ROWS)).toEqual(["Dido", "2 more agents wait to call the model again"]);
		expect(starts({ modelWaits, game: "disconnected" }, HEADER_ROWS)).toEqual(["Can't reach the game. The bridge connects again once the game is running.", "3 more agents wait to call the model again"]);
	});
});
