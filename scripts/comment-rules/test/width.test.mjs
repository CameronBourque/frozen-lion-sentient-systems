// Tests for width.mjs.

import { describe, expect, test } from "vitest";
import { width } from "../src/width.mjs";

describe("width", () => {
	test("counts a tab as 4 columns", () => {
		expect(width("\t-- a")).toBe(8);
	});

	test("counts a character as 1, not its bytes", () => {
		expect(width("-- é")).toBe(4);
	});
});
