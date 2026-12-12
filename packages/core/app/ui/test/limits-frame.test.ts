// @vitest-environment happy-dom
// Tests for limits-frame.ts.

import { beforeEach, describe, expect, test } from "vitest";
import type { LimitsStatus } from "../../../bridge/src/control/limits.js";
import { limitsFrame } from "../src/limits-frame.js";
import type { SidebarFrame } from "../src/sidebar.js";
import { limitsWith, runStatus } from "../../../bridge/test/control/run-status.js";

let frame: SidebarFrame;
let root: HTMLElement;

beforeEach(() => {
	frame = limitsFrame(document);
	root = document.createElement("section");
	root.append(...frame.body);
});

// Each limit's label and value, and its mark when it has one.
const shown = (): string[] => [...root.querySelectorAll("dt")].map((term) => {
	const detail = term.nextElementSibling!;
	const mark = detail.querySelector(".override");

	return `${term.textContent}: ${detail.firstChild!.textContent}${mark === null ? "" : ` (${mark.textContent})`}`;
});

const show = (limits: LimitsStatus): void => frame.setStatus(runStatus({ limits }));

describe("limitsFrame", () => {
	test("lists no limit until the first status", () => {
		expect(frame.title).toBe("Limits");
		expect(shown()).toEqual([]);
	});

	test("lists each limit with its value, and a session limit's count against it", () => {
		show(limitsWith({ turnsPerSession: 8, tokensPerTurn: 200000, costPerSession: 5 }, { turnsPerSession: 5, costPerSession: 0.38 }));

		expect(shown()).toEqual([
			"Turns per session: 5 of 8",
			"Tokens per turn: 200,000",
			"Tokens per session: no limit",
			"Cost per turn: no limit",
			"Cost per session: $0.38 of $5.00",
		]);
	});

	test("marks each limit set for this session, and drops a mark the status drops", () => {
		show(limitsWith({ turnsPerSession: 3 }, {}, ["turnsPerSession"]));

		expect(shown()[0]).toBe("Turns per session: 0 of 3 (set for this session)");

		show(limitsWith({ turnsPerSession: 3 }));

		expect(shown()[0]).toBe("Turns per session: 0 of 3");
	});
});
