// @vitest-environment happy-dom

import { beforeEach, describe, expect, test } from "vitest";
import { showBridgeLine } from "../src/bridge-line.js";

let line: HTMLElement;

beforeEach(() => {
	document.body.innerHTML = "<p hidden></p>";
	line = document.querySelector("p")!;
});

describe("showBridgeLine", () => {
	test("says why the bridge was lost, and when the page connects again", () => {
		const nextTry = new Date("2026-12-07T12:00:30.000Z");

		showBridgeLine(line)({ reason: "The bridge answered 500 to GET /events.", nextTry });

		expect(line.hidden).toBe(false);
		expect(line.textContent).toBe(`Lost the bridge: The bridge answered 500 to GET /events. Connecting again at ${nextTry.toLocaleTimeString()}.`);
	});

	test("hides once the link is open again", () => {
		const setLost = showBridgeLine(line);

		setLost({ reason: "Failed to fetch", nextTry: new Date() });
		setLost(undefined);

		expect(line.hidden).toBe(true);
		expect(line.textContent).toBe("");
	});
});
