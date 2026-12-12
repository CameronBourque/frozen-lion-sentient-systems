// The feed's frame: a tab for the agent actions and one for the log lines,
// each with its list, and Agent actions off while the log leaves them out.
// docs/design/core/bridge-window/status-view.md has the design.

import { FEED_SIZE, type FeedLists, feedListOf } from "../../../bridge/src/control/feed-lists.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import type { LogEventFields } from "../../../bridge/src/log-events.js";
import { ACTION_LEVEL, writesLevel } from "../../../bridge/src/log-levels.js";
import type { LogRecord } from "../../../bridge/src/log.js";

type ListName = keyof FeedLists;

type ActionRecord = LogRecord & LogEventFields<"action">;

// replace sets the lists from a feed event, add takes a log event's record,
// and setStatus turns Agent actions on or off by the log level.
export interface FeedView {
	replace(lists: FeedLists): void;
	add(record: LogRecord): void;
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

const offReason = (level: string): string => `The log level is ${level}, which leaves out agent actions. Set logLevel to ${ACTION_LEVEL} or noisier in the config file to see them.`;

// One tab and its list. show adds records, keeps the newest FEED_SIZE, and
// follows the newest while the list is scrolled to the bottom.
function feedList(document: Document, { name, label, item }: ListSpec) {
	const tab = document.createElement("button");
	const list = document.createElement("ol");

	tab.type = "button";
	tab.className = "tab";
	tab.textContent = label;
	tab.setAttribute("role", "tab");
	list.className = `feed-list ${name}`;
	list.setAttribute("role", "tabpanel");

	// Read before a change, since the change moves the bottom.
	const following = (): boolean => list.scrollTop + list.clientHeight >= list.scrollHeight - 1;

	const show = (records: LogRecord[], follow: boolean): void => {
		list.append(...records.map((record) => item(document, record)));

		while (list.childElementCount > FEED_SIZE) {
			(list.firstElementChild as Element).remove();
		}

		if (follow) {
			list.scrollTop = list.scrollHeight;
		}
	};

	return {
		name,
		tab,
		list,
		replace: (records: LogRecord[]): void => {
			list.replaceChildren();
			show(records, true);
		},
		add: (record: LogRecord): void => show([record], following()),
	};
}

// Draws the frame once. A tab shows its list. While Agent actions is off, the
// frame shows Logs and says why, and the tab chosen last shows again once it
// is back on.
export function showFeed(root: HTMLElement): FeedView {
	const document = root.ownerDocument;
	const tabs = document.createElement("div");
	const note = textElement(document, "p", "feed-note", "");
	const lists = LISTS.map((spec) => feedList(document, spec));
	const byName = Object.fromEntries(lists.map((list) => [list.name, list])) as Record<ListName, typeof lists[number]>;
	const actions = byName.actions;
	let chosen: ListName = "actions";

	const showChosen = (): void => {
		const shown = actions.tab.disabled ? "logs" : chosen;

		for (const { name, tab, list } of lists) {
			tab.setAttribute("aria-selected", String(name === shown));
			list.hidden = name !== shown;
		}
	};

	for (const { name, tab } of lists) {
		tab.addEventListener("click", () => {
			chosen = name;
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
		add: (record) => byName[feedListOf(record)].add(record),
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
