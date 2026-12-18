// Full screen: docs/design/core/bridge-window/console/full-screen/README.md

import fs from "node:fs";
import type { ConsoleLevel } from "../../console-output.js";
import type { Drawing, Render } from "../../model/menu.js";
import type { Control } from "../control.js";
import { FEED_LIST_NAMES, type FeedListName } from "../views/feed-lists.js";
import { type FeedTabs, feedTabs } from "../views/feed-rows.js";
import { summarize } from "../views/status-summary.js";
import { lineHeader, statusScreen } from "./console.js";
import type { FeedPane, PaneChange } from "./feed-pane.js";
import { type LogBody, type Screen, type ScreenSize, layoutScreen, paneHeight, rowsNeeded } from "./layout.js";
import { FOLLOW, PANE_KEYS, type PaneView, type ScreenRow, atOldest, moveView } from "./pane-view.js";

const ENTER = "\x1b[?1049h\x1b[?25l";
const LEAVE = "\x1b[?25h\x1b[?1049l";

// Colour, since a warning on stderr would draw over the screen.
const COLOURS: Record<ConsoleLevel, string> = {
	log: "",
	warn: "\x1b[33m",
	error: "\x1b[31m",
};

// An exit runs no later write, and a write to a Windows terminal is async.
export interface ScreenOutput {
	write: (text: string) => void;
	writeAtExit: (text: string) => void;
	size: () => ScreenSize;
	onResize: (listener: () => void) => () => void;
}

export interface FullScreen {
	drawing: () => Drawing;
	showLog: () => void;
	paneKey: (name: string) => (() => void) | undefined;
	leave: () => void;
	close: (after: string[]) => void;
}

export type FullScreenResult =
	| { ok: true; screen: FullScreen }
	| { ok: false; needed: number };

export function processScreenOutput(): ScreenOutput {
	return {
		write: (text) => process.stdout.write(text),
		writeAtExit: (text) => fs.writeSync(process.stdout.fd, text),
		size: () => ({ columns: process.stdout.columns, rows: process.stdout.rows }),
		onResize: (listener) => {
			process.stdout.on("resize", listener);

			return () => process.stdout.off("resize", listener);
		},
	};
}

// The window opens on Actions too, the first of the feed's lists.
const FIRST_LIST: FeedListName = "actions";

const SWITCH_KEY = "tab";
const SWITCH_LABEL = "[tab] Lists";

const followingAll = (): Record<FeedListName, PaneView> => Object.fromEntries(FEED_LIST_NAMES.map((name) => [name, FOLLOW])) as Record<FeedListName, PaneView>;

// The shown list in brackets, and an off list marked; the note says why.
function tabRows({ tabs, shown, note }: FeedTabs): string[] {
	const row = tabs.map(({ name, label, off }) => name === shown ? `[${label}]` : off ? `${label} (off)` : label).join("  ");

	return note === "" ? [row] : [row, note];
}

// The next list on after the one shown; with only one on, the choice stays.
function nextList({ tabs, shown }: FeedTabs, chosen: FeedListName): FeedListName {
	const on = tabs.filter(({ off }) => !off).map(({ name }) => name);

	return on.length > 1 ? on[(on.indexOf(shown) + 1) % on.length] : chosen;
}

const coloured = ({ text, level }: ScreenRow): string => COLOURS[level] === "" ? text : `${COLOURS[level]}${text}\x1b[39m`;

// No row ends in a line break, which would scroll the screen.
const screenText = (rows: ScreenRow[]): string => rows.map((row, index) => `\x1b[${index + 1};1H\x1b[2K${coloured(row)}`).join("");

export function openFullScreen(pane: FeedPane, control: Pick<Control, "status" | "onStatus">, output: ScreenOutput): FullScreenResult {
	const size = output.size();
	const needed = rowsNeeded(statusScreen(control.status(), "full"), size.columns);

	if (size.rows < needed) {
		return { ok: false, needed };
	}

	const drawings: { render: Render }[] = [];
	let shown: { render: Render } | undefined;
	let open = true;
	let closed = false;
	// Each list keeps its own view, as each of the window's tabs does.
	let views = followingAll();
	let chosen = FIRST_LIST;

	const tabsNow = (): FeedTabs => feedTabs(control.status().logLevel, chosen);

	const logBody = (): LogBody => {
		const tabs = tabsNow();
		const switches = tabs.tabs.filter(({ off }) => !off).length > 1;

		return { kind: "log", heading: tabRows(tabs), labels: switches ? [SWITCH_LABEL] : [], lines: pane.lines(tabs.shown), view: views[tabs.shown] };
	};

	const screenNow = (): Screen => {
		const { summary, keys } = statusScreen(control.status(), "full");

		return shown === undefined ? { summary, keys, body: logBody() } : { summary, keys: [], body: { kind: "drawing", render: shown.render } };
	};

	// A question can still draw after the screen is left, as the bridge exits.
	const draw = (): void => {
		if (!open) {
			return;
		}

		output.write(screenText(layoutScreen(screenNow(), output.size())));
	};

	const changed = (change: PaneChange): void => {
		if (change === "replaced") {
			views = followingAll();
		}

		draw();
	};

	const stops = [pane.onChange(changed), control.onStatus(draw), output.onResize(draw)];

	output.write(ENTER);
	draw();

	const leave = (): void => {
		if (open) {
			open = false;
			stops.forEach((stop) => stop());
			output.writeAtExit(LEAVE);
		}
	};

	const screen: FullScreen = {
		drawing: () => {
			const drawing: { render: Render } = { render: () => [] };

			drawings.push(drawing);

			return {
				draw: (render) => {
					drawing.render = render;
					shown = drawing;
					draw();
				},
				close: () => {
					drawings.splice(drawings.indexOf(drawing), 1);

					const under = drawings.at(-1);

					if (under !== undefined) {
						shown = under;
						draw();
					}
				},
			};
		},
		showLog: () => {
			shown = drawings.at(-1);
			draw();
		},
		paneKey: (name) => {
			if (name === SWITCH_KEY) {
				return () => {
					chosen = nextList(tabsNow(), chosen);
					draw();
				};
			}

			const move = PANE_KEYS.get(name);

			// Tells the pane where the list is, which drops or reads pages.
			return move === undefined ? undefined : () => {
				const size = output.size();
				const list = tabsNow().shown;
				const height = paneHeight(screenNow(), size);
				const view = moveView(pane.lines(list), views[list], move, size.columns, height);

				views[list] = view;
				pane.scrolled(list, view.kind === "follow" ? "follows" : atOldest(pane.lines(list), view, size.columns, height) ? "oldest" : "held");
				draw();
			};
		},
		leave,
		close: (after) => {
			leave();

			if (!closed) {
				closed = true;
				output.writeAtExit(`${[...lineHeader(summarize(control.status())), ...after].join("\n")}\n`);
			}
		},
	};

	return { ok: true, screen };
}
