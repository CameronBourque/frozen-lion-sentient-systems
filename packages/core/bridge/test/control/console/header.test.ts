// Tests for control/console/header.ts: the header's row at several widths, in
// each phase and connection, with limits set, not set, and reached, and the
// rows of the links that are down.

import { describe, expect, test } from "vitest";
import { HEADER_ROWS, headerRows } from "../../../src/control/console/header.js";
import type { RunStatus } from "../../../src/control/runs.js";
import { linkText, summarize } from "../../../src/control/status-summary.js";
import { limitsWith, runStatus } from "../run-status.js";

const MODEL_WAIT = { reason: "The openai model call failed: Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" };

// Each limit set, with 5 turns played, tokens, and a cost.
const SPENDING = limitsWith({ turnsPerSession: 8, tokensPerSession: 2_000_000, costPerSession: 5 }, { turnsPerSession: 5, tokensPerSession: 41_200, costPerSession: 0.38 });

const row = (changes: Partial<RunStatus>, columns = 200): string => headerRows(summarize(runStatus(changes)), columns)[0].text;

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
		const summary = summarize(runStatus({ game: "disconnected", modelWait: MODEL_WAIT }));
		const [model] = summary.links.filter(({ link }) => link === "model");

		expect(headerRows(summary, 20).slice(1)).toEqual([{ text: "Can't reach the gam…", level: "warn" }, { text: "The openai model ca…", level: "warn" }]);
		expect(headerRows(summary, 200)[2].text).toBe(linkText(model));
	});

	test("takes at most HEADER_ROWS rows, with every link down", () => {
		expect(headerRows(summarize(runStatus({ game: "disconnected", modelWait: MODEL_WAIT })), 80)).toHaveLength(HEADER_ROWS);
		expect(headerRows(summarize(runStatus()), 80)).toHaveLength(1);
	});
});
