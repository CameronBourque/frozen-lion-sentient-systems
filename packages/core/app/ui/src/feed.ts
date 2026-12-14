// The feed's frame: a tab for the agent actions and one for the log lines,
// each with its list and its older pages, and Agent actions off while the log
// leaves them out. docs/design/core/bridge-window/page/feed.md has the design.

import { FEED_SIZE, type FeedEntry, type FeedLists, type FeedPage, feedListOf, type RecordCursor } from "../../../bridge/src/control/feed-lists.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import type { LogEventFields } from "../../../bridge/src/log-events.js";
import { ACTION_LEVEL, writesLevel } from "../../../bridge/src/log-levels.js";
import type { LogRecord } from "../../../bridge/src/log.js";
import { type BridgeRequest, read } from "./bridge.js";
import { savedChoice } from "./saved.js";

type ListName = keyof FeedLists;

type ActionRecord = LogRecord & LogEventFields<"action">;

// replace sets the lists from a feed event, add takes a log event's entry,
// and setStatus turns Agent actions on or off by the log level.
export interface FeedView {
	replace(lists: FeedLists): void;
	add(entry: FeedEntry): void;
	setStatus(status: RunStatus): void;
}

function textElement(document: Document, tag: string, className: string, text: string): HTMLElement {
	const element = document.createElement(tag);

	element.className = className;
	element.textContent = text;

	return element;
}

const timeElement = (document: Document, time: string): HTMLElement => textElement(document, "time", "time", new Date(time).toLocaleTimeString("en-US"));

// The time, the tool, and the reason, and why the action failed when it did.
function actionItem(document: Document, record: LogRecord): HTMLElement {
	const { time, tool, reason, ok, failure } = record as ActionRecord;
	const item = document.createElement("li");

	item.classList.toggle("failed", !ok);
	item.append(timeElement(document, time), textElement(document, "span", "tool", tool), textElement(document, "span", "reason", reason));

	if (!ok) {
		item.append(textElement(document, "span", "failure", `Failed: ${failure ?? "no reason given"}`));
	}

	return item;
}

// The words before a warning's or an error's message, as the console has them.
const LEVEL_LABELS: Partial<Record<LogRecord["level"], string>> = { warn: "warning", error: "error" };

// The time and the message, with a warning or an error marked.
function logItem(document: Document, { time, level, msg }: LogRecord): HTMLElement {
	const item = document.createElement("li");
	const label = LEVEL_LABELS[level];

	item.append(timeElement(document, time));

	if (label !== undefined) {
		item.classList.add(level);
		item.append(textElement(document, "span", "level", label));
	}

	item.append(textElement(document, "span", "msg", msg));

	return item;
}

interface ListSpec {
	name: ListName;
	label: string;
	item: (document: Document, record: LogRecord) => HTMLElement;
}

// Each list's tab, in the order they show, and how it draws a record.
const LISTS: ListSpec[] = [
	{ name: "actions", label: "Agent actions", item: actionItem },
	{ name: "logs", label: "Logs", item: logItem },
];

// The tab saved between launches is one of these, and Agent actions by default.
const LIST_NAMES = LISTS.map(({ name }) => name) as [ListName, ...ListName[]];

const offReason = (level: string): string => `The log level is ${level}, which leaves out agent actions. Set logLevel to ${ACTION_LEVEL} or noisier in the config file to see them.`;

// The route that gives a page of the list's records before a cursor.
const recordsPath = (list: ListName, { file, offset }: RecordCursor): string => `/records?${new URLSearchParams({ list, file, offset: String(offset), count: String(FEED_SIZE) }).toString()}`;

// One tab and its list. The list follows the newest record while the user
// leaves it at the bottom, and a list that follows holds only the newest
// FEED_SIZE records. Scrolled up, it keeps every record it has, loads the page
// before its oldest record at the top, and puts the records that arrive under
// a marker. Back at the bottom, it drops the pages and the marker.
// A hidden list has no height, so it can't be measured or scrolled, and the
// browser drops its scroll position. So the list keeps whether it follows,
// and its place, from its scroll events while it shows, and scrolls to them
// when it shows again or its size changes, as when the sidebar opens.
function feedList(document: Document, { name, label, item }: ListSpec, request: BridgeRequest) {
	const tab = document.createElement("button");
	const list = document.createElement("ol");
	const marker = textElement(document, "li", "marker", "New records");
	const failure = textElement(document, "li", "older-failed", "");
	let follows = true;
	let place = 0;
	// The records drawn, oldest first, one for each item but the marker and
	// the failure.
	let entries: FeedEntry[] = [];
	// Whether the bridge may hold records older than the first entry. The
	// bridge keeps the newest FEED_SIZE, so a list with fewer has them all.
	let more = false;
	let loading = false;
	// Counts the drops of the pages, so a page that answers after a drop is
	// dropped too.
	let drops = 0;

	tab.type = "button";
	tab.className = "tab";
	tab.textContent = label;
	tab.setAttribute("role", "tab");
	list.className = `feed-list ${name}`;
	list.setAttribute("role", "tabpanel");

	const scrollToPlace = (): void => {
		list.scrollTop = follows ? list.scrollHeight : place;
	};

	// Keeps the newest FEED_SIZE records, with no marker and no failure, as a
	// list that follows does, and drops a page that is loading.
	const dropPages = (): void => {
		marker.remove();
		failure.remove();

		while (entries.length > FEED_SIZE) {
			entries.shift();
			(list.firstElementChild as Element).remove();
		}

		more = entries.length === FEED_SIZE;
		loading = false;
		drops += 1;
	};

	// Adds the page before the oldest record above it, and keeps the records
	// in view where they were. A page that fails says why, and the list asks
	// for no more until it drops its pages.
	const loadOlder = async (): Promise<void> => {
		const cursor = entries[0]?.cursor;

		if (loading || !more || cursor === undefined) {
			return;
		}

		const drop = drops;

		loading = true;

		const result = await read<FeedPage>(request, recordsPath(name, cursor));

		if (drop !== drops) {
			return;
		}

		loading = false;

		if (!result.ok) {
			more = false;
			failure.textContent = `Can't load older records: ${result.error}`;
			list.prepend(failure);

			return;
		}

		const height = list.scrollHeight;

		more = result.value.more;
		entries = [...result.value.entries, ...entries];
		list.prepend(...result.value.entries.map(({ record }) => item(document, record)));
		list.scrollTop += list.scrollHeight - height;
		place = list.scrollTop;
	};

	list.addEventListener("scroll", () => {
		if (list.hidden) {
			return;
		}

		follows = list.scrollTop + list.clientHeight >= list.scrollHeight - 1;
		place = list.scrollTop;

		if (follows) {
			dropPages();
			scrollToPlace();
		} else if (list.scrollTop < 1) {
			void loadOlder();
		}
	});
	new ResizeObserver(() => {
		if (!list.hidden) {
			scrollToPlace();
		}
	}).observe(list);

	const show = (added: FeedEntry[]): void => {
		entries.push(...added);
		list.append(...added.map(({ record }) => item(document, record)));

		if (follows) {
			dropPages();
			scrollToPlace();
		}
	};

	return {
		name,
		tab,
		list,
		replace: (replaced: FeedEntry[]): void => {
			list.replaceChildren();
			entries = [];
			follows = true;
			show(replaced);
		},
		add: (entry: FeedEntry): void => {
			if (!follows && !marker.isConnected) {
				list.append(marker);
			}

			show([entry]);
		},
		// Each status sets the tabs again, so only a list that was hidden
		// scrolls, and a scroll in progress isn't moved.
		setShown: (shown: boolean): void => {
			const showsAgain = shown && list.hidden;

			list.hidden = !shown;

			if (showsAgain) {
				scrollToPlace();
			}
		},
	};
}

// Draws the frame once, on the tab chosen last, which the page saves between
// launches. A tab shows its list. While Agent actions is off, the frame shows
// Logs and says why, and the tab chosen last shows again once it is back on.
export function showFeed(root: HTMLElement, request: BridgeRequest): FeedView {
	const document = root.ownerDocument;
	const tabs = document.createElement("div");
	const note = textElement(document, "p", "feed-note", "");
	const lists = LISTS.map((spec) => feedList(document, spec, request));
	// The frame draws only the lists in LISTS, and drops the records of others.
	const byName: Partial<Record<ListName, typeof lists[number]>> = Object.fromEntries(lists.map((list) => [list.name, list]));
	// LISTS puts Agent actions first.
	const actions = lists[0];
	const saved = savedChoice("feed-tab", LIST_NAMES);
	let chosen = saved.value;

	const showChosen = (): void => {
		const shown = actions.tab.disabled ? "logs" : chosen;

		for (const { name, tab, setShown } of lists) {
			tab.setAttribute("aria-selected", String(name === shown));
			setShown(name === shown);
		}
	};

	for (const { name, tab } of lists) {
		tab.addEventListener("click", () => {
			chosen = name;
			saved.save(name);
			showChosen();
		});
	}

	tabs.className = "tabs";
	tabs.setAttribute("role", "tablist");
	tabs.append(...lists.map(({ tab }) => tab));
	note.hidden = true;
	root.replaceChildren(tabs, note, ...lists.map(({ list }) => list));
	showChosen();

	return {
		replace: (records) => lists.forEach(({ name, replace }) => replace(records[name])),
		add: (entry) => byName[feedListOf(entry.record)]?.add(entry),
		setStatus: ({ logLevel }) => {
			const on = writesLevel(logLevel, ACTION_LEVEL);

			actions.tab.disabled = !on;
			actions.tab.title = on ? "" : offReason(logLevel);
			note.textContent = on ? "" : offReason(logLevel);
			note.hidden = on;
			showChosen();
		},
	};
}
