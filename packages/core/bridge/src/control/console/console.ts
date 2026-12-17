// The console's status lines and keys over the control layer, the same one the
// window drives.
// docs/design/core/bridge-window/console/keys.md has the design.

import type { ConsoleOutput } from "../../console-output.js";
import { type Ask, type AskText, type Key, type Terminal, readKeys } from "../../model/menu.js";
import type { PickOptions } from "../../model/picker.js";
import type { SetupChoice } from "../../model/setup.js";
import { openLimits } from "./limits-menu.js";
import type { MainMenuOutcome } from "./main-menu.js";
import type { ConnectionHelpOutcome } from "./mcp-screen.js";
import type { ConsolePane } from "./pane.js";
import type { PickOutcome } from "./pick-setup.js";
import type { ActionName } from "../actions.js";
import { SESSION_AMOUNTS, SESSION_UNITS } from "../amounts.js";
import type { FrontEnd } from "../front-end.js";
import type { Connection, Control, RunStatus } from "../runs.js";
import { type StatusSummary, summarize } from "../status-summary.js";

// Which console reads the keys: the full screen, or the line console.
type ConsoleScreen = FrontEnd["screen"];

// screen is the console that reads the keys, which sets the keys it offers.
// ask and askText ask a menu and a line of text in the terminal. askMainMenu
// asks the Main menu and chooses its connection. askConnectionHelp shows the
// MCP configuration until Enter. pickSetup walks the picker and
// applies its choice. savedSetup resolves once the saved setup is applied or
// refused, or at once with none saved. showStatus prints the status lines
// again, and focusKeys gives the keys back to the key table, before each read.
// paneKey gives what a key does in the full screen's pane, which takes its
// keys before the key table, and the line console has no pane. exitAtOnce
// exits with no wait for the Lua command in progress.
export interface ConsoleIo {
	screen: ConsoleScreen;
	control: Pick<Control, "start" | "stop" | "pause" | "resume" | "quit" | "toMainMenu" | "status" | "onStatus" | "setLimits" | "useConfigValue">;
	terminal: Terminal;
	ask: Ask;
	askText: AskText;
	askMainMenu: () => Promise<MainMenuOutcome>;
	askConnectionHelp: () => Promise<ConnectionHelpOutcome>;
	pickSetup: (options: Partial<PickOptions>) => Promise<PickOutcome>;
	savedSetup: Promise<void>;
	showStatus: () => void;
	focusKeys: () => void;
	paneKey?: (name: string) => (() => void) | undefined;
	exitAtOnce: () => void;
}

// show prints the status lines now, and stop stops printing them on each
// change.
export interface StatusView {
	show: () => void;
	stop: () => void;
}

// One press quits. A press while a run stops exits at once, so a stop stuck on
// a Lua command never holds the bridge open.
export function interrupt({ control, exitAtOnce }: Pick<ConsoleIo, "control" | "exitAtOnce">): void {
	if (control.status().phase === "stopping") {
		exitAtOnce();
	} else {
		void control.quit("Ctrl+C was pressed");
	}
}

// A run that plays pauses while the menu is open, so it spends nothing while
// its limits change, and resumes when the menu closes, also after an error. A
// run paused before stays paused. The status lines print again after the
// menu's last drawing: the resume's status change prints them, or show does.
// Ctrl+C in the menu means what it means anywhere else in the console, and
// the run stops still paused.
async function showLimits(io: ConsoleIo): Promise<void> {
	const { control } = io;
	const held = control.status().phase === "running";
	let closed = true;

	if (held) {
		control.pause();
	}

	try {
		closed = await openLimits(io);
	} finally {
		if (closed && held && control.status().phase === "paused") {
			control.resume();
		} else if (closed) {
			io.showStatus();
		}
	}

	if (!closed) {
		interrupt(io);
	}
}

// The applied setup as a choice for the picker to start from. With no model
// applied, such as with --end-turn-only, the picker starts from the saved one.
function appliedChoice({ model, mode }: RunStatus): SetupChoice | undefined {
	return model === undefined || mode === undefined || mode === "end-turn-only" ? undefined : { mode, provider: model.provider, id: model.id, effort: model.effort };
}

// The picker starts from the applied setup, and Back keeps it. An applied pick
// prints the status lines through its status change, so only Back prints them
// again. Ctrl+C in the picker means what it means anywhere else in the
// console.
async function editSetup(io: ConsoleIo): Promise<void> {
	const from = appliedChoice(io.control.status());
	const outcome = await io.pickSetup(from === undefined ? { leave: "back" } : { from, leave: "back" });

	if (outcome === "interrupted") {
		interrupt(io);
	} else if (outcome === "cancelled") {
		io.showStatus();
	}
}

// Enter and Esc both show the log lines again, where h was pressed, and print
// the status lines in the line console, since the Connection help changed no
// status. Ctrl+C means what it means anywhere else in the console.
async function showConnectionHelp(io: ConsoleIo): Promise<void> {
	if (await io.askConnectionHelp() === "interrupted") {
		interrupt(io);
	} else {
		io.showStatus();
	}
}

// What a key does now. A key with no label stays off the key line.
interface KeyPress {
	label?: string;
	press: (io: ConsoleIo) => Promise<void> | void;
}

// A key's press for one control call, which acts while its action does.
interface KeyCall extends Required<KeyPress> {
	action: ActionName;
}

// A key for one or more control calls acts as the first call whose action
// acts, so Space pauses a run that plays and resumes a paused one.
const onAction = (...calls: KeyCall[]) => (status: RunStatus): KeyPress | undefined => calls.find(({ action }) => status.actions[action].acts);

// key names the key as readline does, with a ctrl+ before it when Ctrl is
// held, and shown names it on the key line when the two differ. only names
// the one console that offers the key: Enter prints the status lines, which
// the full screen draws on each change. acts gives
// what a press does in the status, or undefined where the key doesn't act: the
// key line offers it only where it acts, and the reader passes over it
// elsewhere. A key that asks waits, so its menu gets the keys. Enter, h, and
// Ctrl+C are the console's own, with no action in the status.
const KEYS: { key: string; shown?: string; only?: ConsoleScreen; acts: (status: RunStatus) => KeyPress | undefined }[] = [
	{ key: "s", acts: onAction({ action: "start", label: "Start", press: ({ control }) => control.start() }) },
	{ key: "x", acts: onAction({ action: "stop", label: "Stop", press: ({ control }) => void control.stop("x was pressed") }) },
	{ key: "space", acts: onAction({ action: "pause", label: "Pause", press: ({ control }) => control.pause() }, { action: "resume", label: "Resume", press: ({ control }) => control.resume() }) },
	{ key: "e", acts: onAction({ action: "setup", label: "Setup", press: editSetup }) },
	{ key: "l", acts: onAction({ action: "limits", label: "Limits", press: showLimits }) },
	{ key: "h", acts: ({ session, connection }) => session === "ready" && connection === "mcp" ? { label: "Connection help", press: showConnectionHelp } : undefined },
	{ key: "escape", shown: "esc", acts: onAction({ action: "main-menu", label: "Main menu", press: ({ control }) => void control.toMainMenu() }) },
	{ key: "return", shown: "enter", only: "line", acts: () => ({ label: "Status", press: ({ showStatus }) => showStatus() }) },
	{ key: "q", acts: onAction({ action: "quit", label: "Quit", press: ({ control }) => void control.quit("q was pressed") }) },
	{ key: "ctrl+c", acts: () => ({ press: interrupt }) },
];

const keyName = (key: Key | undefined): string => `${key?.ctrl === true ? "ctrl+" : ""}${key?.name ?? ""}`;

// Each key that the console offers and that acts in the status, with what a
// press does.
const keysFor = (status: RunStatus, screen: ConsoleScreen): { key: string; shown?: string; now: KeyPress }[] => KEYS.flatMap(({ key, shown, only, acts }) => {
	const now = only === undefined || only === screen ? acts(status) : undefined;

	return now === undefined ? [] : [{ key, shown, now }];
});

// The turns show on the status line only against a turn count.
function statusLine({ agents, phase, turn, limits }: StatusSummary): string {
	const turns = limits.find(({ name }) => name === "turnsPerSession");
	const parts = [
		"Sentient Systems",
		agents,
		phase,
		turn === undefined ? undefined : `turn ${turn}`,
		turns?.limit === undefined ? undefined : `${turns.played} of ${turns.limit} turns`,
	];

	return parts.filter((part) => part !== undefined).join("   ");
}

// Each spend, against its limit when one is set. The turns show on the
// status line.
function spendLine({ limits }: StatusSummary): string {
	const parts = limits.filter(({ name }) => name !== "turnsPerSession").map(({ name, played, limit, reached }) => {
		const format = SESSION_AMOUNTS[name];
		const of = limit === undefined ? "" : ` of ${format(limit)}`;

		return `${format(played)}${of}${SESSION_UNITS[name]}${reached ? " (limit reached)" : ""}`;
	});

	return `Session spend: ${parts.join(", ")}`;
}

// The line console's header: the status line, then the spend line.
export const lineHeader = (summary: StatusSummary): string[] => [statusLine(summary), spendLine(summary)];

// What the status shows on the screen: its summary, and a label for each key
// that acts and has one. Each renderer lays out its header from the summary
// its own way.
export interface StatusScreen {
	summary: StatusSummary;
	keys: string[];
}

export function statusScreen(status: RunStatus, screen: ConsoleScreen): StatusScreen {
	const keys = keysFor(status, screen).flatMap(({ key, shown, now }) => now.label === undefined ? [] : [`[${shown ?? key}] ${now.label}`]);

	return { summary: summarize(status), keys };
}

// The space between keys on a key line.
export const KEY_GAP = "   ";

// The header, then the keys on one line after a blank line. Enter always acts
// in the line console, so the key line is never empty.
function statusLines(status: RunStatus): string[] {
	const { summary, keys } = statusScreen(status, "line");

	return [...lineHeader(summary), "", keys.join(KEY_GAP)];
}

// What a change prints the status lines again for: the agents, the phase,
// and the keys that act. A new turn, a turn that ends, or a model call prints
// nothing, since the log lines already name each turn, and Enter prints them
// on demand.
const shownState = (status: RunStatus): string => {
	const { summary: { agents, phase }, keys } = statusScreen(status, "line");

	return [agents, phase, ...keys].join("\n");
};

// Prints the status lines when what they show changes, such as a phase, a
// setup that is checked or applied, or a quit, whose lines show the keys that
// still act. They print through the console output, so a menu holds them.
export function showStatus(control: Pick<Control, "onStatus" | "status">, print: ConsoleOutput["print"]): StatusView {
	let shown: string | undefined;

	const printStatus = (status: RunStatus): void => {
		shown = shownState(status);
		print(`\n${statusLines(status).join("\n")}\n`);
	};

	const stop = control.onStatus((status) => {
		if (shownState(status) !== shown) {
			printStatus(status);
		}
	});

	return { show: () => printStatus(control.status()), stop };
}

// Prints each new log line of the pane through the console output, so a menu
// holds it. Returns the call that stops printing.
export function printLines(pane: Pick<ConsolePane, "onLine">, print: ConsoleOutput["print"]): () => void {
	return pane.onLine(({ text, level }) => print(text, level));
}

// Whether a screen asked a question, or has only keys to read.
type ScreenStep = "asked" | "keys";

// The connection the screens last saw, so the Connection help shows once each
// time the connection becomes MCP.
interface ScreenMemory {
	connection: Connection | undefined;
}

// Quit leaves the bridge, as q does, and Ctrl+C means what it means anywhere
// else in the console.
async function mainMenu(io: ConsoleIo): Promise<ScreenStep> {
	const outcome = await io.askMainMenu();

	if (outcome === "chosen") {
		return "asked";
	}

	if (outcome === "quit") {
		void io.control.quit("Quit was chosen on the Main menu");
	} else {
		interrupt(io);
	}

	return "keys";
}

// The saved setup comes first, so the picker asks only when it applied
// nothing. Back returns to the Main menu, so the user can choose MCP.
async function setUpAgent(io: ConsoleIo): Promise<ScreenStep> {
	await io.savedSetup;

	if (io.control.status().setup !== "none") {
		return "asked";
	}

	const outcome = await io.pickSetup({ leave: "back" });

	if (outcome === "interrupted") {
		interrupt(io);

		return "keys";
	}

	if (outcome === "cancelled") {
		io.control.toMainMenu();
	}

	return "asked";
}

// Enter leaves the Connection help for the log lines. It asks nothing that
// changes the status, so the status lines print as they would with no question.
// Esc goes back to the Main menu, which the connection came from.
async function connectionHelp(io: ConsoleIo): Promise<ScreenStep> {
	const outcome = await io.askConnectionHelp();

	if (outcome === "back") {
		io.control.toMainMenu();

		return "asked";
	}

	if (outcome === "interrupted") {
		interrupt(io);
	}

	return "keys";
}

// What the connection's screen asks before its keys: the Main menu with no
// connection, the picker for the built-in agent with no setup, and the
// Connection help when the connection becomes MCP. Each asks only while the
// bridge can act on it, so a quit leaves the keys to read.
function askScreen(io: ConsoleIo, memory: ScreenMemory): Promise<ScreenStep> | ScreenStep {
	const { session, connection, setup, actions } = io.control.status();
	const entered = connection !== memory.connection;

	memory.connection = connection;

	if (connection === "mcp" && entered && session === "ready") {
		return connectionHelp(io);
	}

	if (connection === "none" && actions.connect.acts) {
		return mainMenu(io);
	}

	if (connection === "agent" && setup === "none" && actions.setup.acts) {
		return setUpAgent(io);
	}

	return "keys";
}

// Asks each screen's question until the screen has only keys. Returns whether
// one asked and changed the status.
async function askScreens(io: ConsoleIo, memory: ScreenMemory): Promise<boolean> {
	let asked = false;

	while (await askScreen(io, memory) === "asked") {
		asked = true;
	}

	return asked;
}

// Reads the keys until the input closes. Before each read, the connection's
// screen asks what it needs. The pane takes its keys first, and any other key
// is matched against the status at its press, so it acts only where the key
// line offers it. The status lines print before the first read, since the run
// waits idle and nothing else would show the keys, unless a screen asked,
// whose choices print them as the status changes.
export async function readConsoleKeys(io: ConsoleIo): Promise<void> {
	const memory: ScreenMemory = { connection: undefined };

	if (!await askScreens(io, memory)) {
		io.showStatus();
	}

	for (;;) {
		io.focusKeys();

		const pressed = await readKeys(io.terminal, (key) => {
			const name = keyName(key);

			return io.paneKey?.(name) ?? keysFor(io.control.status(), io.screen).find((row) => row.key === name)?.now.press;
		});

		if (pressed === undefined) {
			return;
		}

		await pressed(io);
		await askScreens(io, memory);
	}
}
