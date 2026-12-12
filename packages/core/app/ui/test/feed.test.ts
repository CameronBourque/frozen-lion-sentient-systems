// @vitest-environment happy-dom
// Tests for feed.ts.

import { beforeEach, describe, expect, test } from "vitest";
import type { LogRecord } from "../../../bridge/src/log.js";
import { FEED_SIZE } from "../../../bridge/src/control/feed-lists.js";
import { type FeedView, showFeed } from "../src/feed.js";
import { runStatus } from "../../../bridge/test/control/run-status.js";

let root: HTMLElement;
let feed: FeedView;

beforeEach(() => {
	document.body.innerHTML = "<section></section>";
	root = document.querySelector("section")!;
	feed = showFeed(root);
	feed.setStatus(runStatus());
});

const TIME = "2026-12-11T15:04:05.000Z";

function action(tool: string, reason: string, failure?: string): LogRecord {
	return { time: TIME, level: "decisions", event: "action", msg: `${tool}: ${reason}`, tool, player: 0, reason, args: {}, ok: failure === undefined, ...(failure === undefined ? {} : { failure }) };
}

const line = (level: LogRecord["level"], msg: string): LogRecord => ({ time: TIME, level, event: "line", msg });

const list = (name: "actions" | "logs"): HTMLOListElement => root.querySelector(`.feed-list.${name}`)!;

const tab = (label: string): HTMLButtonElement => [...root.querySelectorAll<HTMLButtonElement>(".tab")].find((found) => found.textContent === label)!;

// Each item's parts after its time, joined, so a test reads them in order.
const shown = (name: "actions" | "logs"): string[] => [...list(name).children].map((item) => [...item.querySelectorAll(":scope > :not(.time)")].map((part) => part.textContent).join(" | "));

// The list that shows, by its class.
const showing = (): string[] => [...root.querySelectorAll<HTMLElement>(".feed-list")].filter((found) => !found.hidden).map((found) => found.classList[1]);

describe("showFeed", () => {
	test("shows Agent actions first, with a tab for each list", () => {
		expect([...root.querySelectorAll(".tab")].map((found) => found.textContent)).toEqual(["Agent actions", "Logs"]);
		expect(showing()).toEqual(["actions"]);
		expect(tab("Agent actions").getAttribute("aria-selected")).toBe("true");
	});

	test("lists each action's tool and reason, with its local time", () => {
		feed.replace({ actions: [action("found_city", "A river site")], logs: [] });

		expect(shown("actions")).toEqual(["found_city | A river site"]);
		expect(list("actions").querySelector(".time")?.textContent).toBe(new Date(TIME).toLocaleTimeString("en-US"));
	});

	test("marks a failed action with its failure", () => {
		feed.add(action("move_unit", "Scout east", "The tile is blocked"));
		feed.add({ ...action("end_turn", "Done"), ok: false });

		expect(shown("actions")).toEqual(["move_unit | Scout east | Failed: The tile is blocked", "end_turn | Done | Failed: no reason given"]);
		expect(list("actions").children[0].classList.contains("failed")).toBe(true);
	});

	test("puts each record in its list", () => {
		feed.add(action("end_turn", "Done"));
		feed.add(line("info", "Turn 3"));

		expect(shown("actions")).toEqual(["end_turn | Done"]);
		expect(shown("logs")).toEqual(["Turn 3"]);
	});

	test("marks warnings and errors in the logs", () => {
		feed.replace({ actions: [], logs: [line("info", "Connected"), line("warn", "The game is slow"), line("error", "The core mod failed")] });

		expect(shown("logs")).toEqual(["Connected", "warning | The game is slow", "error | The core mod failed"]);
		expect([...list("logs").children].map((item) => item.className)).toEqual(["", "warn", "error"]);
	});

	test("replaces both lists on a feed event, as when a game loads", () => {
		feed.add(action("end_turn", "Old game"));
		feed.add(line("info", "Old game"));
		feed.replace({ actions: [], logs: [line("info", "The game is loading")] });

		expect(shown("actions")).toEqual([]);
		expect(shown("logs")).toEqual(["The game is loading"]);
	});

	test("keeps only the newest records of each list", () => {
		feed.replace({ actions: Array.from({ length: FEED_SIZE }, (_, index) => action("end_turn", `Turn ${index}`)), logs: [] });
		feed.add(action("end_turn", "Newest"));

		expect(list("actions").childElementCount).toBe(FEED_SIZE);
		expect(shown("actions")[0]).toBe("end_turn | Turn 1");
		expect(shown("actions").at(-1)).toBe("end_turn | Newest");
	});

	test("follows the newest record at the bottom, and stays put when scrolled up", () => {
		const element = list("logs");

		Object.defineProperty(element, "scrollHeight", { get: () => 1000 });
		Object.defineProperty(element, "clientHeight", { get: () => 200 });

		element.scrollTop = 800;
		feed.add(line("info", "At the bottom"));
		expect(element.scrollTop).toBe(1000);

		element.scrollTop = 100;
		feed.add(line("info", "Scrolled up"));
		expect(element.scrollTop).toBe(100);
	});

	test("shows the list of the tab clicked", () => {
		tab("Logs").click();

		expect(showing()).toEqual(["logs"]);
		expect(tab("Logs").getAttribute("aria-selected")).toBe("true");
		expect(tab("Agent actions").getAttribute("aria-selected")).toBe("false");

		tab("Agent actions").click();

		expect(showing()).toEqual(["actions"]);
	});

	test("shows Logs while the log leaves the actions out, with the reason, and the chosen tab after", () => {
		const note = root.querySelector<HTMLElement>(".feed-note")!;

		feed.setStatus(runStatus({ logLevel: "info" }));

		expect(tab("Agent actions").disabled).toBe(true);
		expect(tab("Agent actions").title).toBe("The log level is info, which leaves out agent actions. Set logLevel to decisions or noisier in the config file to see them.");
		expect(note.hidden).toBe(false);
		expect(note.textContent).toBe(tab("Agent actions").title);
		expect(showing()).toEqual(["logs"]);

		feed.setStatus(runStatus({ logLevel: "debug" }));

		expect(tab("Agent actions").disabled).toBe(false);
		expect(note.hidden).toBe(true);
		expect(showing()).toEqual(["actions"]);
	});

	test("writes text, not markup, so a record can't add elements", () => {
		feed.add(action("end_turn", "<img src=x>"));
		feed.add(line("warn", "<b>bold</b>"));

		expect(shown("actions")).toEqual(["end_turn | <img src=x>"]);
		expect(shown("logs")).toEqual(["warning | <b>bold</b>"]);
		expect(root.querySelector("img, b")).toBeNull();
	});
});
