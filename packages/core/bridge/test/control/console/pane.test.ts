// Tests: docs/design/core/bridge-window/console/README.md#screen

import { describe, expect, test, vi } from "vitest";
import { createPane } from "../../../src/control/console/pane.js";

describe("createPane", () => {
	test("keeps each line with its number and level, oldest first, at the log level by default", () => {
		const pane = createPane();

		pane.add("first");
		pane.add("second", "warn");

		expect(pane.lines()).toEqual([{ number: 0, text: "first", level: "log" }, { number: 1, text: "second", level: "warn" }]);
	});

	test("drops the oldest line past its cap, and numbers the next lines on from the dropped ones", () => {
		const pane = createPane(2);

		["a", "b", "c"].forEach((text) => pane.add(text));

		expect(pane.lines()).toEqual([{ number: 1, text: "b", level: "log" }, { number: 2, text: "c", level: "log" }]);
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

		expect(listener).toHaveBeenCalledExactlyOnceWith({ number: 0, text: "seen", level: "error" });
	});
});
