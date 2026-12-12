// @vitest-environment happy-dom
// Tests for sidebar.ts.

import { beforeEach, describe, expect, test } from "vitest";
import { showSidebar } from "../src/sidebar.js";
import { runStatus } from "../../../bridge/test/control/run-status.js";

let root: HTMLElement;

beforeEach(() => {
	localStorage.clear();
	document.body.innerHTML = "<div></div>";
	root = document.querySelector("div")!;
});

const frame = (): HTMLElement => root.querySelector("#sidebar-frame")!;

const sliver = (): HTMLElement => root.querySelector(".sliver")!;

const button = (label: string): HTMLButtonElement => root.querySelector(`button[aria-label="${label}"]`)!;

describe("showSidebar", () => {
	test("shows the sidebar at first, with the sliver hidden", () => {
		showSidebar(root, []);

		expect(frame().hidden).toBe(false);
		expect(sliver().hidden).toBe(true);
		expect(button("Hide the sidebar").getAttribute("aria-expanded")).toBe("true");
	});

	test("hides the sidebar on its close button, and moves the focus to the sliver's open button", () => {
		showSidebar(root, []);
		button("Hide the sidebar").click();

		expect(frame().hidden).toBe(true);
		expect(sliver().hidden).toBe(false);
		expect(document.activeElement).toBe(button("Show the sidebar"));
		expect(button("Show the sidebar").getAttribute("aria-expanded")).toBe("false");
	});

	test("shows the sidebar on the sliver's open button, and moves the focus to the close button", () => {
		showSidebar(root, []);
		button("Hide the sidebar").click();
		button("Show the sidebar").click();

		expect(frame().hidden).toBe(false);
		expect(sliver().hidden).toBe(true);
		expect(document.activeElement).toBe(button("Hide the sidebar"));
	});

	test("starts as it was left at the last launch", () => {
		showSidebar(root, []);
		button("Hide the sidebar").click();
		showSidebar(root, []);

		expect(frame().hidden).toBe(true);

		button("Show the sidebar").click();
		showSidebar(root, []);

		expect(frame().hidden).toBe(false);
	});

	test("holds each frame under its title, below the close button, and passes each status to them", () => {
		const statuses: string[] = [];
		const body = document.createElement("p");
		const setStatus = showSidebar(root, [
			{ title: "First", body: [body], setStatus: ({ phase }) => statuses.push(`First ${phase}`) },
			{ title: "Second", body: [], setStatus: ({ phase }) => statuses.push(`Second ${phase}`) },
		]);

		expect([...frame().children].map((child) => child.className)).toEqual(["sidebar-close", "frames"]);
		expect([...frame().querySelectorAll(".frame > h2")].map((heading) => heading.textContent)).toEqual(["First", "Second"]);
		expect(body.parentElement?.className).toBe("frame");

		setStatus(runStatus({ phase: "idle" }));

		expect(statuses).toEqual(["First idle", "Second idle"]);
	});
});
