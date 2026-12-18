// Feed: docs/design/core/bridge-window/page/feed/frame.md

import { FEED_LIST_NAMES, FEED_SIZE, type FeedEntry, type FeedListName, type FeedLists, type FeedPage, feedListOf, type RecordCursor } from "../../../bridge/src/control/views/feed-lists.js";
import { type FeedRow, feedRow, feedTabs } from "../../../bridge/src/control/views/feed-rows.js";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import type { LogLevel } from "../../../bridge/src/log-levels.js";
import type { LogRecord } from "../../../bridge/src/log.js";
import { type BridgeRequest, readPath } from "./bridge.js";
import { savedChoice } from "./saved.js";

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

// A log row's class is its level, which marks a warning or an error in color.
function rowItem(document: Document, row: FeedRow): HTMLElement {
	const item = document.createElement("li");

	item.append(textElement(document, "time", "time", row.time));

	if (row.shape === "log") {
		if (row.label !== undefined) {
			item.classList.add(row.level);
			item.append(textElement(document, "span", "level", row.label));
		}

		item.append(textElement(document, "span", "msg", row.text));

		return item;
	}

	item.classList.toggle("failed", row.failure !== undefined);
	item.append(textElement(document, "span", "kind", row.kind), textElement(document, "span", "text", row.text));

	for (const [className, text] of [["detail", row.detail], ["failure", row.failure]]) {
		if (text !== undefined) {
			item.append(textElement(document, "span", className as string, text));
		}
	}

	return item;
}

const item = (document: Document, record: LogRecord): HTMLElement => rowItem(document, feedRow(record));

const recordsPath = (list: FeedListName, { file, offset }: RecordCursor): string => `/records?${new URLSearchParams({ list, file, offset: String(offset), count: String(FEED_SIZE) }).toString()}`;

// Following and scrolling: docs/design/core/bridge-window/page/feed/frame.md
function feedList(document: Document, name: FeedListName, request: BridgeRequest) {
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
	const lists = FEED_LIST_NAMES.map((name) => feedList(document, name, request));
	const byName = Object.fromEntries(lists.map((list) => [list.name, list])) as Record<FeedListName, typeof lists[number]>;
	const saved = savedChoice("feed-tab", FEED_LIST_NAMES);
	let chosen = saved.value;
	let logLevel: LogLevel | undefined;

	const showChosen = (): void => {
		const { tabs: states, shown, note: offNote } = feedTabs(logLevel, chosen);

		for (const { name, label, off, reason } of states) {
			byName[name].tab.textContent = label;
			byName[name].tab.disabled = off;
			byName[name].tab.title = reason;
		}

		note.textContent = offNote;
		note.hidden = offNote === "";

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
	root.replaceChildren(tabs, note, ...lists.map(({ list }) => list));
	showChosen();

	return {
		replace: (records) => lists.forEach(({ name, replace }) => replace(records[name])),
		add: (entry) => byName[feedListOf(entry.record)].add(entry),
		setStatus: (status) => {
			logLevel = status.logLevel;
			showChosen();
		},
	};
}
