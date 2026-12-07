// Tests for the console output: lines print at once, or wait for a hold to end.

import { describe, expect, test, vi } from "vitest";
import { type ConsoleLevel, consoleOutput } from "../src/console-output.js";

function recorded(): { lines: [string, ConsoleLevel][]; output: ReturnType<typeof consoleOutput> } {
	const lines: [string, ConsoleLevel][] = [];

	return { lines, output: consoleOutput((line, level) => lines.push([line, level])) };
}

describe("consoleOutput", () => {
	test("prints a line at once with its level, or as a plain line", () => {
		const { lines, output } = recorded();

		output.print("a warning", "warn");
		output.print("a line");

		expect(lines).toEqual([["a warning", "warn"], ["a line", "log"]]);
	});

	test("holds the lines until the hold ends, then prints them in order", () => {
		const { lines, output } = recorded();
		const release = output.hold();

		output.print("first");
		output.print("second", "error");
		expect(lines).toEqual([]);

		release();

		expect(lines).toEqual([["first", "log"], ["second", "error"]]);
	});

	test("holds until every hold ends", () => {
		const { lines, output } = recorded();
		const outer = output.hold();
		const inner = output.hold();

		output.print("held");
		inner();
		expect(lines).toEqual([]);

		outer();

		expect(lines).toEqual([["held", "log"]]);
	});

	test("prints to the console by default", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

		consoleOutput().print("careful", "warn");

		expect(warn).toHaveBeenCalledWith("careful");
	});
});
