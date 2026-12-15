import { describe, expect, test, vi } from "vitest";
import { createPane } from "../../../src/control/console/pane.js";

describe("createPane", () => {
	test("keeps each line with its level, oldest first, at the log level by default", () => {
		const pane = createPane();

		pane.add("first");
		pane.add("second", "warn");

		expect(pane.lines()).toEqual([{ text: "first", level: "log" }, { text: "second", level: "warn" }]);
	});

	test("drops the oldest line past its cap", () => {
		const pane = createPane(2);

		["a", "b", "c"].forEach((text) => pane.add(text));

		expect(pane.lines().map(({ text }) => text)).toEqual(["b", "c"]);
	});

	test("keeps 1000 lines by default", () => {
		const pane = createPane();

		Array.from({ length: 1001 }, (_, line) => pane.add(String(line)));

		expect(pane.lines()).toHaveLength(1000);
		expect(pane.lines()[0].text).toBe("1");
	});

	test("calls each listener with each new line until it stops", () => {
		const pane = createPane();
		const listener = vi.fn();
		const stop = pane.onLine(listener);

		pane.add("seen", "error");
		stop();
		pane.add("unseen");

		expect(listener).toHaveBeenCalledExactlyOnceWith({ text: "seen", level: "error" });
	});
});
