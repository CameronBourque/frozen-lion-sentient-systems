// @vitest-environment happy-dom

import { beforeEach, describe, expect, test } from "vitest";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { showSidebar } from "../src/sidebar.js";
import { sessionStatus } from "../../../bridge/test/control/session-status.js";

let root: HTMLElement;

beforeEach(() => {
	localStorage.clear();
	document.body.innerHTML = "<div></div>";
	root = document.querySelector("div")!;
});

const NO_FRAMES = { agent: [], mcp: [] };

// The title of each frame that shows.
const titles = (): string[] => [...root.querySelectorAll<HTMLElement>(".frame")].filter((each) => !each.hidden).map((each) => each.querySelector("h2")!.textContent);

const frame = (): HTMLElement => root.querySelector("#sidebar-frame")!;

const sliver = (): HTMLElement => root.querySelector(".sliver")!;

const button = (label: string): HTMLButtonElement => root.querySelector(`button[aria-label="${label}"]`)!;

describe("showSidebar", () => {
	test("shows the sidebar at first, with the sliver hidden", () => {
		showSidebar(root, NO_FRAMES);

		expect(frame().hidden).toBe(false);
		expect(sliver().hidden).toBe(true);
		expect(button("Hide the sidebar").getAttribute("aria-expanded")).toBe("true");
	});

	test("hides the sidebar on its close button, and moves the focus to the sliver's open button", () => {
		showSidebar(root, NO_FRAMES);
		button("Hide the sidebar").click();

		expect(frame().hidden).toBe(true);
		expect(sliver().hidden).toBe(false);
		expect(document.activeElement).toBe(button("Show the sidebar"));
		expect(button("Show the sidebar").getAttribute("aria-expanded")).toBe("false");
	});

	test("shows the sidebar on the sliver's open button, and moves the focus to the close button", () => {
		showSidebar(root, NO_FRAMES);
		button("Hide the sidebar").click();
		button("Show the sidebar").click();

		expect(frame().hidden).toBe(false);
		expect(sliver().hidden).toBe(true);
		expect(document.activeElement).toBe(button("Hide the sidebar"));
	});

	test("starts as it was left at the last launch", () => {
		showSidebar(root, NO_FRAMES);
		button("Hide the sidebar").click();
		showSidebar(root, NO_FRAMES);

		expect(frame().hidden).toBe(true);

		button("Show the sidebar").click();
		showSidebar(root, NO_FRAMES);

		expect(frame().hidden).toBe(false);
	});

	test("holds each frame under its title, below the close button, and passes each status to them", () => {
		const statuses: string[] = [];
		const body = document.createElement("p");
		const setStatus = showSidebar(root, { agent: [
			{ title: "First", body: [body], setStatus: ({ phase }) => statuses.push(`First ${phase}`) },
			{ title: "Second", body: [], setStatus: ({ phase }) => statuses.push(`Second ${phase}`) },
		], mcp: [] });

		expect([...frame().children].map((child) => child.className)).toEqual(["sidebar-close", "frames"]);
		expect([...frame().querySelectorAll(".frame > h2")].map((heading) => heading.textContent)).toEqual(["First", "Second"]);
		expect(body.parentElement?.className).toBe("frame");

		setStatus(sessionStatus({ phase: "idle" }));

		expect(statuses).toEqual(["First idle", "Second idle"]);
	});

	test("shows each connection's frames, draws a shared frame once, and passes each status to every frame", () => {
		const statuses: string[] = [];
		const frameOf = (title: string) => ({ title, body: [], setStatus: ({ connection }: SessionStatus) => statuses.push(`${title} ${connection}`) });
		const [shared, agentOnly, mcpOnly] = [frameOf("Shared"), frameOf("Agent"), frameOf("MCP")];
		const setStatus = showSidebar(root, { agent: [shared, agentOnly], mcp: [shared, mcpOnly] });

		expect(titles()).toEqual(["Shared", "Agent"]);

		setStatus(sessionStatus({ connection: "mcp", phase: "idle" }));

		expect(titles()).toEqual(["Shared", "MCP"]);
		expect(statuses).toEqual(["Shared mcp", "Agent mcp", "MCP mcp"]);

		setStatus(sessionStatus({ connection: "none", phase: "idle" }));

		expect(titles()).toEqual(["Shared", "MCP"]);

		setStatus(sessionStatus({ connection: "agent", phase: "idle" }));

		expect(titles()).toEqual(["Shared", "Agent"]);
		expect(frame().querySelectorAll(".frame")).toHaveLength(3);
	});
});
