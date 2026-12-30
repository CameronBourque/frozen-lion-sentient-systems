// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { LogRecord } from "../../../bridge/src/log.js";
import { FEED_SIZE, type FeedEntry, type FeedListName, type FeedPage } from "../../../bridge/src/control/views/feed-lists.js";
import type { BridgeRequest } from "../src/bridge.js";
import { type FeedView, showFeed } from "../src/feed.js";
import { sessionStatus } from "../../../bridge/test/control/session-status.js";

let root: HTMLElement;
let feed: FeedView;
let resizeCallbacks: (() => void)[];
let request: ReturnType<typeof vi.fn<BridgeRequest>>;
// The bridge's answer to each request.
let answer: () => Promise<Response>;

// resize() calls each observer, as a browser does when a size changes.
class FakeResizeObserver {
	constructor(callback: () => void) {
		resizeCallbacks.push(callback);
	}

	observe(): void {}
}

const resize = (): void => resizeCallbacks.forEach((callback) => callback());

beforeEach(() => {
	resizeCallbacks = [];
	vi.stubGlobal("ResizeObserver", FakeResizeObserver);
	localStorage.clear();
	document.body.innerHTML = "<section></section>";
	root = document.querySelector("section")!;
	answer = () => Promise.resolve(Response.json({ entries: [], more: false }));
	request = vi.fn<BridgeRequest>(() => answer());
	feed = showFeed(root, request);
	feed.setStatus(sessionStatus());
});

afterEach(() => {
	vi.unstubAllGlobals();
});

const TIME = "2026-12-11T15:04:05.000Z";

function action(tool: string, reason: string, failure?: string): FeedEntry {
	return { record: { time: TIME, level: "decisions", event: "action", msg: `${tool}: ${reason}`, tool, player: 0, reason, args: {}, ok: failure === undefined, ...(failure === undefined ? {} : { failure }) } };
}

const line = (level: LogRecord["level"], msg: string): FeedEntry => ({ record: { time: TIME, level, event: "line", msg } });

const note = (event: string, fields: Record<string, unknown>, failure?: string): FeedEntry => ({
	record: { time: TIME, level: "decisions", event, msg: event, player: 0, ...fields, ok: failure === undefined, ...(failure === undefined ? {} : { failure }) },
});

const list = (name: FeedListName): HTMLOListElement => root.querySelector(`.feed-list.${name}`)!;

const tab = (label: string): HTMLButtonElement => [...root.querySelectorAll<HTMLButtonElement>(".tab")].find((found) => found.textContent === label)!;

// Or the text of an item with no parts, such as the marker.
const shown = (name: FeedListName): string[] => [...list(name).children].map((item) => item.childElementCount === 0 ? item.textContent : [...item.querySelectorAll(":scope > :not(.time)")].map((part) => part.textContent).join(" | "));

// 1000 pixels tall, showing 200, since happy-dom lays nothing out.
function sized(name: FeedListName): HTMLOListElement {
	const element = list(name);

	Object.defineProperty(element, "scrollHeight", { get: () => 1000 });
	Object.defineProperty(element, "clientHeight", { get: () => 200 });

	return element;
}

// happy-dom sends no scroll event for a set scrollTop, and a browser does.
function scrollTo(element: HTMLElement, top: number): void {
	element.scrollTop = top;
	element.dispatchEvent(new Event("scroll"));
}

// The list that shows, by its class.
const showing = (): string[] => [...root.querySelectorAll<HTMLElement>(".feed-list")].filter((found) => !found.hidden).map((found) => found.classList[1]);

describe("showFeed", () => {
	test("shows Actions first, with a tab for each list", () => {
		expect([...root.querySelectorAll(".tab")].map((found) => found.textContent)).toEqual(["Actions", "Notes", "Logs"]);
		expect(showing()).toEqual(["actions"]);
		expect(tab("Actions").getAttribute("aria-selected")).toBe("true");
	});

	test("lists each action's tool in words and its reason, with its local time", () => {
		feed.replace({ actions: [action("set_production", "Campus first")], notes: [], logs: [] });

		expect(shown("actions")).toEqual(["Player 0 | Set production | Campus first"]);
		expect(list("actions").querySelector(".time")?.textContent).toBe(new Date(TIME).toLocaleTimeString("en-US"));
	});

	test("names an action by its order, for a tool that takes many", () => {
		feed.add({ record: { ...action("unit_action", "A river site").record, order: "found_city" } });
		feed.add({ record: { ...action("spy_mission", "Their treasury is full").record, order: "SIPHON_FUNDS" } });

		expect(shown("actions")).toEqual(["Player 0 | Found city | A river site", "Player 0 | Siphon funds | Their treasury is full"]);
	});

	test("puts the agent's name before the kind", () => {
		feed.add({ record: { ...action("end_turn", "Done").record, playerName: "Dido" } });

		expect(shown("actions")).toEqual(["Dido | End turn | Done"]);
		expect(list("actions").querySelector(".agent")?.textContent).toBe("Dido");
	});

	test("marks a failed action with its failure", () => {
		feed.add(action("move_unit", "Scout east", "The tile is blocked"));
		feed.add({ record: { ...action("end_turn", "Done").record, ok: false } });

		expect(shown("actions")).toEqual(["Player 0 | Move unit | Scout east | Failed: The tile is blocked", "Player 0 | End turn | Done | Failed: no reason given"]);
		expect(list("actions").children[0].classList.contains("failed")).toBe(true);
	});

	test("puts each record in its list", () => {
		feed.add(action("end_turn", "Done"));
		feed.add(line("info", "Turn 3"));

		expect(shown("actions")).toEqual(["Player 0 | End turn | Done"]);
		expect(shown("logs")).toEqual(["Turn 3"]);
	});

	test("lists each note's kind and text in Notes, not in Logs", () => {
		feed.add(note("plan", { tool: "update_plan", plan: "Take the coast." }));
		feed.add(note("journal", { tool: "add_journal_entry", turn: 4, entry: "Met Rome." }));
		feed.add(note("decision", { tool: "record_decision", turn: 4, decision: "Settle the coast.", reason: "Fish and a harbor.", id: 1 }));
		feed.add(note("decision_result", { tool: "record_result", id: 1, result: "The city grew fast." }));

		expect(shown("notes")).toEqual([
			"Player 0 | Plan | Take the coast.",
			"Player 0 | Journal | Met Rome.",
			"Player 0 | Decision 1 | Settle the coast. | Because: Fish and a harbor.",
			"Player 0 | Result of 1 | The city grew fast.",
		]);
		expect(list("notes").querySelector(".detail")?.textContent).toBe("Because: Fish and a harbor.");
		expect(list("notes").querySelector(".time")?.textContent).toBe(new Date(TIME).toLocaleTimeString("en-US"));
		expect(shown("logs")).toEqual([]);
	});

	test("marks a note that wasn't saved with its failure", () => {
		feed.add(note("decision", { tool: "record_decision", turn: 4, decision: "Settle the coast.", reason: "Fish." }, "Couldn't save your decision: disk full"));
		feed.add(note("decision_result", { tool: "record_result", id: 4, result: "Took two cities." }, "No decision has the id 4."));
		feed.add({ record: { ...note("plan", { tool: "update_plan", plan: "Take the coast." }).record, ok: false } });

		expect(shown("notes")).toEqual([
			"Player 0 | Decision | Settle the coast. | Because: Fish. | Not saved: Couldn't save your decision: disk full",
			"Player 0 | Result of 4 | Took two cities. | Not saved: No decision has the id 4.",
			"Player 0 | Plan | Take the coast. | Not saved: no reason given",
		]);
		expect([...list("notes").children].map((item) => item.classList.contains("failed"))).toEqual([true, true, true]);
	});

	test("marks warnings and errors in the logs", () => {
		feed.replace({ actions: [], notes: [], logs: [line("info", "Connected"), line("warn", "The game is slow"), line("error", "The core mod failed")] });

		expect(shown("logs")).toEqual(["Connected", "warning | The game is slow", "error | The core mod failed"]);
		expect([...list("logs").children].map((item) => item.className)).toEqual(["", "warn", "error"]);
	});

	test("replaces both lists on a feed event, as when a game loads", () => {
		feed.add(action("end_turn", "Old game"));
		feed.add(line("info", "Old game"));
		feed.replace({ actions: [], notes: [], logs: [line("info", "The game is loading")] });

		expect(shown("actions")).toEqual([]);
		expect(shown("logs")).toEqual(["The game is loading"]);
	});

	test("keeps only the newest records of each list", () => {
		feed.replace({ actions: Array.from({ length: FEED_SIZE }, (_, index) => action("end_turn", `Turn ${index}`)), notes: [], logs: [] });
		feed.add(action("end_turn", "Newest"));

		expect(list("actions").childElementCount).toBe(FEED_SIZE);
		expect(shown("actions")[0]).toBe("Player 0 | End turn | Turn 1");
		expect(shown("actions").at(-1)).toBe("Player 0 | End turn | Newest");
	});

	test("follows the newest record at the bottom, and stays put when scrolled up", () => {
		const element = sized("logs");

		tab("Logs").click();
		scrollTo(element, 800);
		feed.add(line("info", "At the bottom"));
		expect(element.scrollTop).toBe(1000);

		scrollTo(element, 100);
		feed.add(line("info", "Scrolled up"));
		expect(element.scrollTop).toBe(100);
	});

	test("follows again after a feed event", () => {
		const element = sized("actions");

		scrollTo(element, 100);
		feed.replace({ actions: [action("end_turn", "New game")], notes: [], logs: [] });

		expect(element.scrollTop).toBe(1000);
	});

	test("shows a list that followed at its newest record when its tab shows again", () => {
		const element = sized("logs");

		feed.add(line("info", "While hidden"));
		// The browser drops a hidden list's place, and scrolls it to the top.
		scrollTo(element, 0);
		tab("Logs").click();

		expect(element.scrollTop).toBe(1000);
	});

	test("keeps the place of a list scrolled up when its tab shows again", () => {
		const element = sized("logs");

		tab("Logs").click();
		scrollTo(element, 100);
		tab("Actions").click();
		element.scrollTop = 0;
		feed.add(line("info", "While hidden"));
		tab("Logs").click();

		expect(element.scrollTop).toBe(100);
	});

	test("keeps a shown list where it is on each status", () => {
		const element = sized("actions");

		scrollTo(element, 800);
		element.scrollTop = 500;
		feed.setStatus(sessionStatus());

		expect(element.scrollTop).toBe(500);
	});

	test("scrolls a shown list that follows to its newest record when its size changes", () => {
		const actions = sized("actions");
		const logs = sized("logs");

		// A narrower list wraps its text onto more lines, so its bottom moves.
		actions.scrollTop = 600;
		logs.scrollTop = 0;
		resize();

		expect(actions.scrollTop).toBe(1000);
		expect(logs.scrollTop).toBe(0);
	});

	test("shows the list of the tab clicked", () => {
		tab("Logs").click();

		expect(showing()).toEqual(["logs"]);
		expect(tab("Logs").getAttribute("aria-selected")).toBe("true");
		expect(tab("Actions").getAttribute("aria-selected")).toBe("false");

		tab("Actions").click();

		expect(showing()).toEqual(["actions"]);
	});

	test("opens on the tab chosen at the last launch", () => {
		tab("Logs").click();
		feed = showFeed(root, request);

		expect(showing()).toEqual(["logs"]);

		tab("Actions").click();
		feed = showFeed(root, request);

		expect(showing()).toEqual(["actions"]);
	});

	test("turns off each tab whose records the log leaves out, shows Logs with the reason, and the chosen tab after", () => {
		const reason = root.querySelector<HTMLElement>(".feed-note")!;

		tab("Notes").click();
		feed.setStatus(sessionStatus({ logLevel: "info" }));

		expect([tab("Actions"), tab("Notes"), tab("Logs")].map((found) => found.disabled)).toEqual([true, true, false]);
		expect(tab("Actions").title).toBe("The log level is info, which leaves out agent actions. Set logLevel to decisions or noisier in the config file to see them.");
		expect(tab("Notes").title).toBe("The log level is info, which leaves out the agent's notes. Set logLevel to decisions or noisier in the config file to see them.");
		expect(reason.hidden).toBe(false);
		expect(reason.textContent).toBe("The log level is info, which leaves out agent actions and the agent's notes. Set logLevel to decisions or noisier in the config file to see them.");
		expect(showing()).toEqual(["logs"]);

		feed.setStatus(sessionStatus({ logLevel: "error" }));

		expect(tab("Logs").disabled).toBe(false);

		feed.setStatus(sessionStatus({ logLevel: "debug" }));

		expect(tab("Notes").disabled).toBe(false);
		expect(reason.hidden).toBe(true);
		expect(showing()).toEqual(["notes"]);
	});

	test("writes text, not markup, so a record can't add elements", () => {
		feed.add(action("end_turn", "<img src=x>"));
		feed.add(line("warn", "<b>bold</b>"));

		expect(shown("actions")).toEqual(["Player 0 | End turn | <img src=x>"]);
		expect(shown("logs")).toEqual(["warning | <b>bold</b>"]);
		expect(root.querySelector("img, b")).toBeNull();
	});

	describe("older pages", () => {
		// An action with a cursor at its index, so each record names its place.
		const placed = (index: number): FeedEntry => ({ ...action("end_turn", `Turn ${index}`), cursor: { file: "game.log", offset: index } });
		const newest = (): FeedEntry[] => Array.from({ length: FEED_SIZE }, (_, index) => placed(index + 1000));

		// 10 pixels per item, showing 200.
		function grown(): HTMLOListElement {
			const element = list("actions");

			Object.defineProperty(element, "scrollHeight", { get: () => element.childElementCount * 10 });
			Object.defineProperty(element, "clientHeight", { get: () => 200 });

			return element;
		}

		const answerPage = (page: FeedPage): void => {
			answer = () => Promise.resolve(Response.json(page));
		};

		// Lets the request and its answer finish.
		const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

		test("loads the page before the oldest record at the top, and keeps the records in view where they were", async () => {
			const element = grown();

			feed.replace({ actions: newest(), notes: [], logs: [] });
			answerPage({ entries: [placed(1), placed(2)], more: true });
			scrollTo(element, 0);
			await settle();

			expect(request).toHaveBeenCalledWith("/records?list=actions&file=game.log&offset=1000&count=500");
			expect(shown("actions").slice(0, 3)).toEqual(["Player 0 | End turn | Turn 1", "Player 0 | End turn | Turn 2", "Player 0 | End turn | Turn 1000"]);
			expect(element.scrollTop).toBe(20);

			scrollTo(element, 0);
			await settle();

			expect(request).toHaveBeenLastCalledWith("/records?list=actions&file=game.log&offset=1&count=500");
		});

		test("asks for nothing while the list holds fewer records than the bridge keeps, or its oldest has no cursor", async () => {
			const element = grown();

			feed.replace({ actions: newest().slice(1), notes: [], logs: [] });
			scrollTo(element, 0);
			feed.replace({ actions: [action("end_turn", "No cursor"), ...newest().slice(1)], notes: [], logs: [] });
			scrollTo(element, 0);
			await settle();

			expect(request).not.toHaveBeenCalled();
		});

		test("asks once at a time, and no more once a page says nothing older is left", async () => {
			const element = grown();

			feed.replace({ actions: newest(), notes: [], logs: [] });
			answerPage({ entries: [placed(1)], more: false });
			scrollTo(element, 0);
			scrollTo(element, 0);
			await settle();
			scrollTo(element, 0);
			await settle();

			expect(request).toHaveBeenCalledOnce();
		});

		test("says why a page didn't load, and asks no more until it is back at the bottom", async () => {
			const element = grown();

			feed.replace({ actions: newest(), notes: [], logs: [] });
			answer = () => Promise.reject(new Error("refused"));
			scrollTo(element, 0);
			await settle();
			scrollTo(element, 0);
			await settle();

			expect(shown("actions")[0]).toBe("Can't load older records: Can't reach the bridge: refused");
			expect(request).toHaveBeenCalledOnce();

			scrollTo(element, element.scrollHeight);

			expect(shown("actions")[0]).toBe("Player 0 | End turn | Turn 1000");
		});

		test("shows the records that arrive while scrolled up under a marker, and keeps every record", () => {
			const element = grown();

			feed.replace({ actions: newest(), notes: [], logs: [] });
			scrollTo(element, 100);
			feed.add(action("end_turn", "Live one"));
			feed.add(action("end_turn", "Live two"));

			expect(shown("actions").slice(-3)).toEqual(["New records", "Player 0 | End turn | Live one", "Player 0 | End turn | Live two"]);
			expect(shown("actions")[0]).toBe("Player 0 | End turn | Turn 1000");
			expect(element.scrollTop).toBe(100);
		});

		test("drops the loaded pages and the marker back at the bottom, and keeps the newest records", async () => {
			const element = grown();

			feed.replace({ actions: newest(), notes: [], logs: [] });
			answerPage({ entries: [placed(1)], more: true });
			scrollTo(element, 0);
			await settle();
			feed.add(action("end_turn", "Live"));
			scrollTo(element, element.scrollHeight);

			expect(shown("actions")).toHaveLength(FEED_SIZE);
			expect(shown("actions")[0]).toBe("Player 0 | End turn | Turn 1001");
			expect(shown("actions").at(-1)).toBe("Player 0 | End turn | Live");
			expect(element.scrollTop).toBe(element.scrollHeight);
		});

		test("drops a page that answers after a feed event", async () => {
			const element = grown();
			const page = Promise.withResolvers<Response>();

			feed.replace({ actions: newest(), notes: [], logs: [] });
			answer = () => page.promise;
			scrollTo(element, 0);
			feed.replace({ actions: [action("end_turn", "New game")], notes: [], logs: [] });
			page.resolve(Response.json({ entries: [placed(1)], more: true }));
			await settle();

			expect(shown("actions")).toEqual(["Player 0 | End turn | New game"]);
		});
	});
});
