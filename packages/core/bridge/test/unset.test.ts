// Tests for unset.ts.

import { describe, expect, test } from "vitest";
import { UNSET, reachesLimit } from "../src/unset.js";

describe("reachesLimit", () => {
	test("reaches a limit that the spend meets or passes", () => {
		expect(reachesLimit(5, 5)).toBe(true);
		expect(reachesLimit(6, 5)).toBe(true);
	});

	test("doesn't reach a limit above the spend", () => {
		expect(reachesLimit(4, 5)).toBe(false);
	});

	test("never reaches an unset limit", () => {
		expect(reachesLimit(0, UNSET)).toBe(false);
		expect(reachesLimit(1_000_000, UNSET)).toBe(false);
	});
});
