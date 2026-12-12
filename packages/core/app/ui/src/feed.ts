// The feed's frame: the Agent actions list, each action with its reason, off
// while the log leaves the actions out.
// docs/design/core/bridge-window/status-view.md has the design.

import type { FeedLists } from "../../../bridge/src/control/feed.js";
import { FEED_SIZE } from "../../../bridge/src/control/feed-size.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import type { LogEventFields } from "../../../bridge/src/log-events.js";
import { ACTION_LEVEL, writesLevel } from "../../../bridge/src/log-levels.js";
import type { LogRecord } from "../../../bridge/src/log.js";

type ActionRecord = LogRecord & LogEventFields<"action">;

// replace sets the lists from a feed event, add takes a log event's record,
// and setStatus turns the list on or off by the log level.
export interface FeedView {
	replace(lists: FeedLists): void;
	add(record: LogRecord): void;
	setStatus(status: RunStatus): void;
}

const isAction = (record: LogRecord): record is ActionRecord => record.event === "action";

function textElement(document: Document, tag: string, className: string, text: string): HTMLElement {
	const element = document.createElement(tag);

	element.className = className;
	element.textContent = text;

	return element;
}

// The time, the tool, and the reason, and why the action failed when it did.
function actionItem(document: Document, { time, tool, reason, ok, failure }: ActionRecord): HTMLElement {
	const item = document.createElement("li");

	item.classList.toggle("failed", !ok);
	item.append(
		textElement(document, "time", "time", new Date(time).toLocaleTimeString("en-US")),
		textElement(document, "span", "tool", tool),
		textElement(document, "span", "reason", reason),
	);

	if (!ok) {
		item.append(textElement(document, "span", "failure", `Failed: ${failure ?? "no reason given"}`));
	}

	return item;
}

const offReason = (level: string): string => `The log level is ${level}, which leaves out agent actions. Set logLevel to ${ACTION_LEVEL} or noisier in the config file to see them.`;

// Draws the frame once, with the Agent actions tab and its list. The list
// keeps the newest FEED_SIZE actions, and follows the newest while it is
// scrolled to the bottom.
export function showFeed(root: HTMLElement): FeedView {
	const document = root.ownerDocument;
	const tab = document.createElement("button");
	const tabs = document.createElement("div");
	const note = textElement(document, "p", "feed-note", "");
	const list = document.createElement("ol");

	tab.type = "button";
	tab.className = "tab";
	tab.textContent = "Agent actions";
	tab.setAttribute("role", "tab");
	tab.setAttribute("aria-selected", "true");
	tabs.className = "tabs";
	tabs.setAttribute("role", "tablist");
	tabs.append(tab);
	list.className = "feed-list";
	note.hidden = true;
	root.replaceChildren(tabs, note, list);

	// Read before a change, since the change moves the bottom.
	const following = (): boolean => list.scrollTop + list.clientHeight >= list.scrollHeight - 1;

	const show = (records: ActionRecord[], follow: boolean): void => {
		list.append(...records.map((record) => actionItem(document, record)));

		while (list.childElementCount > FEED_SIZE) {
			(list.firstElementChild as Element).remove();
		}

		if (follow) {
			list.scrollTop = list.scrollHeight;
		}
	};

	return {
		replace: ({ actions }) => {
			list.replaceChildren();
			show(actions.filter(isAction), true);
		},
		add: (record) => {
			if (isAction(record)) {
				show([record], following());
			}
		},
		setStatus: ({ logLevel }) => {
			const on = writesLevel(logLevel, ACTION_LEVEL);

			tab.disabled = !on;
			tab.title = on ? "" : offReason(logLevel);
			note.textContent = on ? "" : offReason(logLevel);
			note.hidden = on;
			list.hidden = !on;
		},
	};
}
