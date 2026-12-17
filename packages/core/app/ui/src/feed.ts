// Feed: docs/design/core/bridge-window/page/feed/frame.md

import { FEED_LIST_NAMES, FEED_LISTS, FEED_SIZE, type FeedEntry, type FeedListName, type FeedLists, type FeedPage, feedListOf, type RecordCursor } from "../../../bridge/src/control/views/feed-lists.js";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import type { LogEventFields } from "../../../bridge/src/log-events.js";
import { LOG_LEVELS, type LogLevel, writesLevel } from "../../../bridge/src/log-levels.js";
import type { LogRecord } from "../../../bridge/src/log.js";
import { type BridgeRequest, readPath } from "./bridge.js";
import { savedChoice } from "./saved.js";

type ActionRecord = LogRecord & LogEventFields<"action">;

type NoteEvent = typeof FEED_LISTS.notes.events[number];

export interface FeedView {
	replace(lists: FeedLists): void;
	add(entry: FeedEntry): void;
	setStatus(status: SessionStatus): void;
}

function textElement(document: Document, tag: string, className: string, text: string): HTMLElement {
	const element = document.createElement(tag);

	element.className = className;
	element.textContent = text;

	return element;
}

const timeElement = (document: Document, time: string): HTMLElement => textElement(document, "time", "time", new Date(time).toLocaleTimeString("en-US"));

interface Shown {
	kind: string;
	text: string;
	detail?: string;
}

// Found city for found_city.
function words(name: string): string {
	const spaced = name.toLowerCase().replaceAll("_", " ");

	return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function kindItem(document: Document, { time, ok, failure }: { time: string; ok: boolean; failure?: string }, { kind, text, detail }: Shown, failed: string): HTMLElement {
	const item = document.createElement("li");

	item.classList.toggle("failed", !ok);
	item.append(timeElement(document, time), textElement(document, "span", "kind", kind), textElement(document, "span", "text", text));

	if (detail !== undefined) {
		item.append(textElement(document, "span", "detail", detail));
	}

	if (!ok) {
		item.append(textElement(document, "span", "failure", `${failed}: ${failure ?? "no reason given"}`));
	}

	return item;
}

// Named by its order, for a tool that takes many, or by its tool.
function actionItem(document: Document, record: LogRecord): HTMLElement {
	const action = record as ActionRecord;

	return kindItem(document, action, { kind: words(action.order ?? action.tool), text: action.reason }, "Failed");
}

const NOTES: { [Name in NoteEvent]: (record: LogEventFields<Name>) => Shown } = {
	plan: ({ plan }) => ({ kind: "Plan", text: plan }),
	journal: ({ entry }) => ({ kind: "Journal", text: entry }),
	decision: ({ id, decision, reason }) => ({ kind: id === undefined ? "Decision" : `Decision ${id}`, text: decision, detail: `Because: ${reason}` }),
	decision_result: ({ id, result }) => ({ kind: `Result of ${id}`, text: result }),
};

function noteItem(document: Document, record: LogRecord): HTMLElement {
	const note = record as LogRecord & LogEventFields<NoteEvent>;

	return kindItem(document, note, NOTES[record.event as NoteEvent](record as never), "Not saved");
}

// As the console labels them.
const LEVEL_LABELS: Partial<Record<LogRecord["level"], string>> = { warn: "warning", error: "error" };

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
	name: FeedListName;
	label: string;
	records: string;
	item: (document: Document, record: LogRecord) => HTMLElement;
}

// In the order of the feed's lists.
const LIST_TABS: Record<FeedListName, Omit<ListSpec, "name">> = {
	actions: { label: "Actions", records: "agent actions", item: actionItem },
	notes: { label: "Notes", records: "the agent's notes", item: noteItem },
	logs: { label: "Logs", records: "log lines", item: logItem },
};

const LISTS: ListSpec[] = FEED_LIST_NAMES.map((name) => ({ name, ...LIST_TABS[name] }));

const noisiest = (levels: LogLevel[]): LogLevel => LOG_LEVELS[Math.max(...levels.map((level) => LOG_LEVELS.indexOf(level)))];

const offReason = (logLevel: LogLevel, off: ListSpec[]): string => `The log level is ${logLevel}, which leaves out ${off.map(({ records }) => records).join(" and ")}. Set logLevel to ${noisiest(off.map(({ name }) => FEED_LISTS[name].level))} or noisier in the config file to see them.`;

const recordsPath = (list: FeedListName, { file, offset }: RecordCursor): string => `/records?${new URLSearchParams({ list, file, offset: String(offset), count: String(FEED_SIZE) }).toString()}`;

// Following and scrolling: docs/design/core/bridge-window/page/feed/frame.md
function feedList(document: Document, { name, label, item }: ListSpec, request: BridgeRequest) {
	const tab = document.createElement("button");
	const list = document.createElement("ol");
	const marker = textElement(document, "li", "marker", "New records");
	const failure = textElement(document, "li", "older-failed", "");
	let follows = true;
	let place = 0;
	// Oldest first, one for each item but the marker and the failure.
	let entries: FeedEntry[] = [];
	// The bridge keeps the newest FEED_SIZE, so fewer means all.
	let more = false;
	let loading = false;
	// So a page that answers after a drop is dropped too.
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

	// A failed page stops more loads until the pages drop.
	const loadOlder = async (): Promise<void> => {
		const cursor = entries[0]?.cursor;

		if (loading || !more || cursor === undefined) {
			return;
		}

		const drop = drops;

		loading = true;

		const result = await readPath<FeedPage>(request, recordsPath(name, cursor));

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
		// Only a list that was hidden scrolls, so a scroll in progress stays.
		setShown: (shown: boolean): void => {
			const showsAgain = shown && list.hidden;

			list.hidden = !shown;

			if (showsAgain) {
				scrollToPlace();
			}
		},
	};
}

// While the chosen tab is off, Logs shows and says why.
export function showFeed(root: HTMLElement, request: BridgeRequest): FeedView {
	const document = root.ownerDocument;
	const tabs = document.createElement("div");
	const note = textElement(document, "p", "feed-note", "");
	const lists = LISTS.map((spec) => feedList(document, spec, request));
	const byName = Object.fromEntries(lists.map((list) => [list.name, list])) as Record<FeedListName, typeof lists[number]>;
	const saved = savedChoice("feed-tab", FEED_LIST_NAMES);
	let chosen = saved.value;

	const showChosen = (): void => {
		const shown = byName[chosen].tab.disabled ? "logs" : chosen;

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
		add: (entry) => byName[feedListOf(entry.record)].add(entry),
		setStatus: ({ logLevel }) => {
			const off = LISTS.filter(({ name }) => !writesLevel(logLevel, FEED_LISTS[name].level));

			for (const { name, tab } of lists) {
				const spec = off.find((found) => found.name === name);

				tab.disabled = spec !== undefined;
				tab.title = spec === undefined ? "" : offReason(logLevel, [spec]);
			}

			note.textContent = off.length === 0 ? "" : offReason(logLevel, off);
			note.hidden = off.length === 0;
			showChosen();
		},
	};
}
