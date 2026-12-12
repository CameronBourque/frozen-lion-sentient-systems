// @vitest-environment happy-dom
// Tests for feed.ts.

import { beforeEach, describe, expect, test } from "vitest";
import type { LogRecord } from "../../../bridge/src/log.js";
import { FEED_SIZE } from "../../../bridge/src/control/feed-size.js";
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

const list = (): HTMLOListElement => root.querySelector(".feed-list")!;

// Each action's tool and reason, and its failure when it failed.
const shown = (): string[] => [...list().children].map((item) => [...item.querySelectorAll(".tool, .reason, .failure")].map((part) => part.textContent).join(" | "));

describe("showFeed", () => {
	test("lists each action's tool and reason, with its local time", () => {
		feed.replace({ actions: [action("found_city", "A river site")], logs: [] });

		expect(shown()).toEqual(["found_city | A river site"]);
		expect(list().querySelector(".time")?.textContent).toBe(new Date(TIME).toLocaleTimeString("en-US"));
	});

	test("marks a failed action with its failure", () => {
		feed.add(action("move_unit", "Scout east", "The tile is blocked"));
		feed.add({ ...action("end_turn", "Done"), ok: false });

		expect(shown()).toEqual(["move_unit | Scout east | Failed: The tile is blocked", "end_turn | Done | Failed: no reason given"]);
		expect(list().children[0].classList.contains("failed")).toBe(true);
	});

	test("adds the actions of log events, and leaves out the other records", () => {
		feed.add(action("end_turn", "Done"));
		feed.add({ time: TIME, level: "info", event: "turn", msg: "Turn 3" });

		expect(shown()).toEqual(["end_turn | Done"]);
	});

	test("replaces the list on a feed event, as when a game loads", () => {
		feed.add(action("end_turn", "Old game"));
		feed.replace({ actions: [], logs: [] });

		expect(shown()).toEqual([]);
	});

	test("keeps only the newest actions", () => {
		feed.replace({ actions: Array.from({ length: FEED_SIZE }, (_, index) => action("end_turn", `Turn ${index}`)), logs: [] });
		feed.add(action("end_turn", "Newest"));

		expect(list().childElementCount).toBe(FEED_SIZE);
		expect(shown()[0]).toBe("end_turn | Turn 1");
		expect(shown().at(-1)).toBe("end_turn | Newest");
	});

	test("follows the newest action at the bottom, and stays put when scrolled up", () => {
		const element = list();

		Object.defineProperty(element, "scrollHeight", { get: () => 1000 });
		Object.defineProperty(element, "clientHeight", { get: () => 200 });

		element.scrollTop = 800;
		feed.add(action("end_turn", "At the bottom"));
		expect(element.scrollTop).toBe(1000);

		element.scrollTop = 100;
		feed.add(action("end_turn", "Scrolled up"));
		expect(element.scrollTop).toBe(100);
	});

	test("turns Agent actions off with the reason while the log leaves the actions out", () => {
		const tab = root.querySelector<HTMLButtonElement>(".tab")!;
		const note = root.querySelector<HTMLElement>(".feed-note")!;

		feed.setStatus(runStatus({ logLevel: "info" }));

		expect(tab.disabled).toBe(true);
		expect(tab.title).toBe("The log level is info, which leaves out agent actions. Set logLevel to decisions or noisier in the config file to see them.");
		expect(note.hidden).toBe(false);
		expect(note.textContent).toBe(tab.title);
		expect(list().hidden).toBe(true);

		feed.setStatus(runStatus({ logLevel: "debug" }));

		expect(tab.disabled).toBe(false);
		expect(note.hidden).toBe(true);
		expect(list().hidden).toBe(false);
	});

	test("writes text, not markup, so a reason can't add elements", () => {
		feed.add(action("end_turn", "<img src=x>"));

		expect(shown()).toEqual(["end_turn | <img src=x>"]);
		expect(list().querySelector("img")).toBeNull();
	});
});
