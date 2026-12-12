// Tests for control/limit-rows.ts.

import { describe, expect, test } from "vitest";
import { LIMIT_ROW_NAMES, fieldValue, limitRow, shownValue, typedValue, withoutField } from "../../src/control/limit-rows.js";
import { UNSET } from "../../src/unset.js";
import { limitsWith } from "./run-status.js";

describe("LIMIT_ROW_NAMES", () => {
	test("lists the turn count, then each token and cost limit, a turn's before a session's", () => {
		expect(LIMIT_ROW_NAMES).toEqual(["turnsPerSession", "tokensPerTurn", "tokensPerSession", "costPerTurn", "costPerSession"]);
	});
});

describe("limitRow", () => {
	test("asks for a session limit from now, with its unit", () => {
		expect(limitRow("costPerSession")).toMatchObject({ label: "Cost per session", question: "US dollars to spend from now" });
	});
});

describe("shownValue", () => {
	test("shows a session limit as its count against the limit, in its unit", () => {
		expect(shownValue(limitsWith({ costPerSession: 5 }, { costPerSession: 0.38 }), "costPerSession")).toBe("$0.38 of $5.00");
		expect(shownValue(limitsWith({ turnsPerSession: 8 }, { turnsPerSession: 5 }), "turnsPerSession")).toBe("5 of 8");
	});

	test("shows a turn limit as its value alone", () => {
		expect(shownValue(limitsWith({ tokensPerTurn: 200000 }), "tokensPerTurn")).toBe("200,000");
	});

	test("shows a limit with no value as no limit", () => {
		expect(shownValue(limitsWith({}), "tokensPerSession")).toBe("no limit");
	});
});

describe("fieldValue", () => {
	test("starts a session limit at what is left of it, which reads back as the limit that applies", () => {
		const limits = limitsWith({ turnsPerSession: 8, costPerSession: 5 }, { turnsPerSession: 5, costPerSession: 0.38 });

		expect(fieldValue(limits, "turnsPerSession")).toBe("3");
		expect(fieldValue(limits, "costPerSession")).toBe("$4.62");
		expect(limits.counted.turnsPerSession + typedValue(fieldValue(limits, "turnsPerSession"))).toBe(8);
	});

	test("starts a reached session limit at 0", () => {
		expect(fieldValue(limitsWith({ turnsPerSession: 8 }, { turnsPerSession: 9 }), "turnsPerSession")).toBe("0");
	});

	test("starts a turn limit at its value, and a limit with none blank", () => {
		expect(fieldValue(limitsWith({ tokensPerTurn: 200000 }), "tokensPerTurn")).toBe("200,000");
		expect(fieldValue(limitsWith({}), "costPerTurn")).toBe("");
	});
});

describe("typedValue", () => {
	test("reads a value as the front ends show it", () => {
		expect(typedValue(" 41,200 ")).toBe(41200);
		expect(typedValue("$1.50")).toBe(1.5);
	});

	test("reads blank as no limit, and other text as no number", () => {
		expect(typedValue("  ")).toBe(UNSET);
		expect(typedValue("ten")).toBeNaN();
	});
});

describe("withoutField", () => {
	test("leaves out the field the control layer names", () => {
		expect(withoutField("limits.turnsPerSession: Write -1 for no limit")).toBe("Write -1 for no limit");
	});
});
