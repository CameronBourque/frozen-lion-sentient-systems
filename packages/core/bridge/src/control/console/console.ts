// Console keys: docs/design/core/bridge-window/console/keys.md

import type { ConsoleOutput } from "../../console-output.js";
import { type Ask, type AskText, type Key, type Terminal, readKeys } from "../../model/menu.js";
import type { PickOptions } from "./picker.js";
import type { SetupChoice } from "../../model/setup.js";
import { openLimits } from "./limits-menu.js";
import type { MainMenuOutcome } from "./main-menu.js";
import type { ConnectionHelpOutcome } from "./mcp-screen.js";
import type { PickOutcome } from "./pick-setup.js";
import type { ActionName } from "../actions.js";
import type { CommandInput, CommandName } from "../commands/list.js";
import { SESSION_AMOUNTS, SESSION_UNITS } from "../views/amounts.js";
import { ended } from "../commands/command.js";
import type { FrontEnd } from "../front-end.js";
import type { Control } from "../control.js";
import type { Connection, SessionStatus } from "../session-store.js";
import { type StatusSummary, summarize } from "../views/status-summary.js";

type ConsoleScreen = FrontEnd["screen"];

export interface ConsoleIo {
	screen: ConsoleScreen;
	control: Pick<Control, "call" | "status" | "onStatus">;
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

export interface StatusView {
	show: () => void;
	stop: () => void;
}

// A second press exits at once, so a stuck stop never holds the bridge.
export function interrupt({ control, exitAtOnce }: Pick<ConsoleIo, "control" | "exitAtOnce">): void {
	if (control.status().phase === "stopping") {
		exitAtOnce();
	} else {
		void control.call("quit", { reason: "Ctrl+C was pressed" });
	}
}

async function showLimits(io: ConsoleIo): Promise<void> {
	const { control } = io;
	const held = control.status().phase === "running";
	let closed = true;

	if (held) {
		void control.call("pause", {});
	}

	try {
		closed = await openLimits(io);
	} finally {
		if (closed && held && control.status().phase === "paused") {
			void control.call("resume", {});
		} else if (closed) {
			io.showStatus();
		}
	}

	if (!closed) {
		interrupt(io);
	}
}

// With no model applied, the picker starts from the saved one.
function appliedChoice({ model, mode }: SessionStatus): SetupChoice | undefined {
	return model === undefined || mode === undefined || mode === "end-turn-only" ? undefined : { mode, provider: model.provider, id: model.id, effort: model.effort };
}

// An applied pick prints the status through its change, so only Back does.
async function editSetup(io: ConsoleIo): Promise<void> {
	const from = appliedChoice(io.control.status());
	const outcome = await io.pickSetup(from === undefined ? { leave: "back" } : { from, leave: "back" });

	if (outcome === "interrupted") {
		interrupt(io);
	} else if (outcome === "cancelled") {
		io.showStatus();
	}
}

// The Connection help changed no status, so print the status lines.
async function showConnectionHelp(io: ConsoleIo): Promise<void> {
	if (await io.askConnectionHelp() === "interrupted") {
		interrupt(io);
	} else {
		io.showStatus();
	}
}

// A key with no label stays off the key line.
interface KeyPress {
	label?: string;
	press: (io: ConsoleIo) => Promise<void> | void;
}

interface KeyCall extends Required<KeyPress> {
	action: ActionName;
}

// The command is the action, so the key can't gate on one name and run another.
function runs<Name extends CommandName>(command: Name, label: string, input: CommandInput<Name>, { waits = false } = {}): KeyCall {
	return {
		action: command,
		label,
		press: async ({ control }) => {
			const reply = control.call(command, input);

			if (waits) {
				await ended(reply);
			}
		},
	};
}

// A key that opens the console's own menu for an action, such as Limits.
const opens = (action: ActionName, label: string, press: KeyPress["press"]): KeyCall => ({ action, label, press });

// The first call whose action acts, so Space pauses or resumes.
const onAction = (...calls: KeyCall[]) => (status: SessionStatus): KeyPress | undefined => calls.find(({ action }) => status.actions[action].acts);

// key is readline's name, with ctrl+ before it while Ctrl is held.
const KEYS: { key: string; shown?: string; only?: ConsoleScreen; acts: (status: SessionStatus) => KeyPress | undefined }[] = [
	{ key: "s", acts: onAction(runs("start", "Start", {}, { waits: true })) },
	{ key: "x", acts: onAction(runs("stop", "Stop", { reason: "x was pressed" })) },
	{ key: "space", acts: onAction(runs("pause", "Pause", {}), runs("resume", "Resume", {})) },
	{ key: "e", acts: onAction(opens("setup", "Setup", editSetup)) },
	{ key: "l", acts: onAction(opens("limits", "Limits", showLimits)) },
	{ key: "h", acts: ({ session, connection }) => session === "ready" && connection === "mcp" ? { label: "Connection help", press: showConnectionHelp } : undefined },
	{ key: "escape", shown: "esc", acts: onAction(runs("main-menu", "Main menu", {})) },
	{ key: "return", shown: "enter", only: "line", acts: () => ({ label: "Status", press: ({ showStatus }) => showStatus() }) },
	{ key: "q", acts: onAction(runs("quit", "Quit", { reason: "q was pressed" })) },
	{ key: "ctrl+c", acts: () => ({ press: interrupt }) },
];

const keyName = (key: Key | undefined): string => `${key?.ctrl === true ? "ctrl+" : ""}${key?.name ?? ""}`;

const keysFor = (status: SessionStatus, screen: ConsoleScreen): { key: string; shown?: string; now: KeyPress }[] => KEYS.flatMap(({ key, shown, only, acts }) => {
	const now = only === undefined || only === screen ? acts(status) : undefined;

	return now === undefined ? [] : [{ key, shown, now }];
});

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

function spendLine({ limits }: StatusSummary): string {
	const parts = limits.filter(({ name }) => name !== "turnsPerSession").map(({ name, played, limit, reached }) => {
		const format = SESSION_AMOUNTS[name];
		const of = limit === undefined ? "" : ` of ${format(limit)}`;

		return `${format(played)}${of}${SESSION_UNITS[name]}${reached ? " (limit reached)" : ""}`;
	});

	return `Session spend: ${parts.join(", ")}`;
}

export const lineHeader = (summary: StatusSummary): string[] => [statusLine(summary), spendLine(summary)];

export interface StatusScreen {
	summary: StatusSummary;
	keys: string[];
}

export function statusScreen(status: SessionStatus, screen: ConsoleScreen): StatusScreen {
	const keys = keysFor(status, screen).flatMap(({ key, shown, now }) => now.label === undefined ? [] : [`[${shown ?? key}] ${now.label}`]);

	return { summary: summarize(status), keys };
}

export const KEY_GAP = "   ";

// Enter always acts in the line console, so the key line is never empty.
function statusLines(status: SessionStatus): string[] {
	const { summary, keys } = statusScreen(status, "line");

	return [...lineHeader(summary), "", keys.join(KEY_GAP)];
}

const shownState = (status: SessionStatus): string => {
	const { summary: { agents, phase }, keys } = statusScreen(status, "line");

	return [agents, phase, ...keys].join("\n");
};

// Through the console output, so a menu holds the lines.
export function showStatus(control: Pick<Control, "onStatus" | "status">, print: ConsoleOutput["print"]): StatusView {
	let shown: string | undefined;

	const printStatus = (status: SessionStatus): void => {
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

// Prints through the console output, so a menu holds the lines.
export function linePrinter(print: ConsoleOutput["print"]): { print: ConsoleOutput["print"]; stop: () => void } {
	let printing = true;

	return {
		print: (text, level) => {
			if (printing) {
				print(text, level);
			}
		},
		stop: () => {
			printing = false;
		},
	};
}

type ScreenStep = "asked" | "keys";

// So the Connection help shows once each time the connection becomes MCP.
interface ScreenMemory {
	connection: Connection | undefined;
}

async function mainMenu(io: ConsoleIo): Promise<ScreenStep> {
	const outcome = await io.askMainMenu();

	if (outcome === "chosen") {
		return "asked";
	}

	if (outcome === "quit") {
		void io.control.call("quit", { reason: "Quit was chosen on the Main menu" });
	} else {
		interrupt(io);
	}

	return "keys";
}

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
		void io.control.call("main-menu", {});
	}

	return "asked";
}

async function connectionHelp(io: ConsoleIo): Promise<ScreenStep> {
	const outcome = await io.askConnectionHelp();

	if (outcome === "back") {
		void io.control.call("main-menu", {});

		return "asked";
	}

	if (outcome === "interrupted") {
		interrupt(io);
	}

	return "keys";
}

// Each asks only while the bridge can act on it, so a quit reads keys.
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

async function askScreens(io: ConsoleIo, memory: ScreenMemory): Promise<boolean> {
	let asked = false;

	while (await askScreen(io, memory) === "asked") {
		asked = true;
	}

	return asked;
}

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
