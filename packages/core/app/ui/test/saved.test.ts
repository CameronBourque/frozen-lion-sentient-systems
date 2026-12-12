// @vitest-environment happy-dom
// Tests for saved.ts.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { savedChoice } from "../src/saved.js";

const COLORS = ["gold", "blue"] as const;

beforeEach(() => {
	localStorage.clear();
});

afterEach(() => {
	vi.restoreAllMocks();
});

// A storage whose every call fails, as one the browser refuses does.
const refusing = {
	getItem: () => {
		throw new Error("Storage is off");
	},
	setItem: () => {
		throw new Error("Storage is full");
	},
} as unknown as Storage;

describe("savedChoice", () => {
	test("gives the first value when none is saved", () => {
		expect(savedChoice("color", COLORS).value).toBe("gold");
	});

	test("gives the value saved before", () => {
		savedChoice("color", COLORS).save("blue");

		expect(localStorage.getItem("color")).toBe("blue");
		expect(savedChoice("color", COLORS).value).toBe("blue");
	});

	test("gives the first value for one it doesn't list, as from an older page", () => {
		localStorage.setItem("color", "red");

		expect(savedChoice("color", COLORS).value).toBe("gold");
	});

	test("warns and gives the first value when the storage can't be read, and a save doesn't throw", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const choice = savedChoice("color", COLORS, refusing);

		expect(choice.value).toBe("gold");
		expect(() => choice.save("blue")).not.toThrow();
		expect(warn.mock.calls).toEqual([
			["Can't read the saved color, so the page uses its default: Storage is off"],
			["Can't save the color, so the next launch uses its default: Storage is full"],
		]);
	});
});
