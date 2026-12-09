// The console's status lines and keys over the control layer, the same one the
// window drives. docs/design/core/bridge-window/console.md has the design.

import { reachesLimit } from "../../agents/spend.js";
import { UNSET } from "../../config.js";
import type { ConsoleOutput } from "../../console-output.js";
import { type Ask, type AskText, type Key, type Terminal, readKeys } from "../../model/menu.js";
import { dollars, tokenCount } from "./amounts.js";
import { openLimits } from "./limits-menu.js";
import type { ActionName } from "../actions.js";
import type { Control, RunPhase, RunStatus } from "../runs.js";

// ask and askText ask a menu and a line of text in the terminal. showStatus
// prints the status lines again. exitAtOnce exits with no wait for the Lua
// command in progress.
export interface ConsoleIo {
	control: Pick<Control, "start" | "stop" | "pause" | "resume" | "quit" | "status" | "onStatus" | "setLimits" | "setTurns" | "useConfigValue">;
	terminal: Terminal;
	ask: Ask;
	askText: AskText;
	showStatus: () => void;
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

// A person who quits the picker that a start asks quits the bridge, as at
// startup.
async function startRun({ control }: ConsoleIo): Promise<void> {
	if (!await control.start()) {
		await control.quit("The picker was closed");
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

const PHASES: Record<RunPhase, string> = {
	setup: "setting up",
	idle: "idle",
	running: "running",
	paused: "paused",
	stopping: "stopping",
};

// What a key does now. A key with no label stays off the key line.
interface KeyPress {
	label?: string;
	press: (io: ConsoleIo) => Promise<void> | void;
}

// A key's press for one control call, which acts while its action does.
interface KeyCall extends Required<KeyPress> {
	action: ActionName;
}

// The picker reads the keys while a model is chosen, so the console's keys,
// all but Ctrl+C, act only once it closes.
const pickerAsks = (status: RunStatus): boolean => status.phase === "setup";

// A key for one or more control calls acts as the first call whose action
// acts, so Space pauses a run that plays and resumes a paused one.
const onAction = (...calls: KeyCall[]) => (status: RunStatus): KeyPress | undefined => pickerAsks(status) ? undefined : calls.find(({ action }) => status.actions[action].acts);

// key names the key as readline does, with a ctrl+ before it when Ctrl is
// held, and shown names it on the key line when the two differ. acts gives
// what a press does in the status, or undefined where the key doesn't act: the
// key line offers it only where it acts, and the reader passes over it
// elsewhere. A key that asks waits, so its menu gets the keys. Enter and
// Ctrl+C are the console's own, with no action in the status.
const KEYS: { key: string; shown?: string; acts: (status: RunStatus) => KeyPress | undefined }[] = [
	{ key: "s", acts: onAction({ action: "start", label: "Start", press: startRun }) },
	{ key: "x", acts: onAction({ action: "stop", label: "Stop", press: ({ control }) => void control.stop("x was pressed") }) },
	{ key: "space", acts: onAction({ action: "pause", label: "Pause", press: ({ control }) => control.pause() }, { action: "resume", label: "Resume", press: ({ control }) => control.resume() }) },
	{ key: "l", acts: onAction({ action: "limits", label: "Limits", press: showLimits }) },
	{ key: "return", shown: "enter", acts: (status) => pickerAsks(status) ? undefined : { label: "Status", press: ({ showStatus }) => showStatus() } },
	{ key: "q", acts: onAction({ action: "quit", label: "Quit", press: ({ control }) => void control.quit("q was pressed") }) },
	{ key: "ctrl+c", acts: () => ({ press: interrupt }) },
];

const keyName = (key: Key | undefined): string => `${key?.ctrl === true ? "ctrl+" : ""}${key?.name ?? ""}`;

// Each key that acts in the status, with what a press does.
const keysFor = (status: RunStatus): { key: string; shown?: string; now: KeyPress }[] => KEYS.flatMap(({ key, shown, acts }) => {
	const now = acts(status);

	return now === undefined ? [] : [{ key, shown, now }];
});

// Agents play with a model, end each turn with no model, or don't play.
function agentName(status: RunStatus): string {
	if (status.mode === "end-turn-only") {
		return "end turn only";
	}

	return status.model?.id ?? "no model";
}

// The spend, against its limit when one is set.
function againstLimit(spent: number, limit: number, format: (value: number) => string, unit: string): string {
	const of = limit === UNSET ? "" : ` of ${format(limit)}`;
	const reached = reachesLimit(spent, limit) ? " (limit reached)" : "";

	return `${format(spent)}${of}${unit}${reached}`;
}

function statusLine(status: RunStatus): string {
	const { turn, limits } = status;
	const parts = [
		"Sentient Systems",
		agentName(status),
		PHASES[status.phase],
		turn === undefined ? undefined : `turn ${turn}`,
		limits.turns === UNSET ? undefined : `${limits.turnsLeft} of ${limits.turns} turns left`,
	];

	return parts.filter((part) => part !== undefined).join("   ");
}

// The cost shows once there is one or a limit for it, since a model with no
// price never counts a dollar.
function spendLine(status: RunStatus): string {
	const { spend, limits: { spending } } = status;
	const parts = [againstLimit(spend.tokens, spending.tokensPerRun, tokenCount, " tokens")];

	if (spend.cost > 0 || spending.costPerRun !== UNSET) {
		parts.push(againstLimit(spend.cost, spending.costPerRun, dollars, ""));
	}

	return `Run spend: ${parts.join(", ")}`;
}

// The keys that act in the status, after a blank line, or nothing when none
// does.
function keyLines(status: RunStatus): string[] {
	const keys = keysFor(status).flatMap(({ key, shown, now }) => now.label === undefined ? [] : [`[${shown ?? key}] ${now.label}`]);

	return keys.length === 0 ? [] : ["", keys.join("   ")];
}

function statusLines(status: RunStatus): string[] {
	return [statusLine(status), spendLine(status), ...keyLines(status)];
}

// Prints the status lines when the phase changes. In a ready session the
// phase decides the actions, so the key line changes with it. A quit changes
// the session first, and its stopping lines show the keys that still act. A
// new turn, a turn that ends, or a model call prints nothing, since the log
// lines already name each turn, and Enter prints them on demand. They print
// through the console output, so a menu holds them.
export function showStatus(control: Pick<Control, "onStatus" | "status">, print: ConsoleOutput["print"]): StatusView {
	let shown: RunPhase | undefined;

	const printStatus = (status: RunStatus): void => {
		shown = status.phase;
		print(`\n${statusLines(status).join("\n")}\n`);
	};

	const stop = control.onStatus((status) => {
		if (status.phase !== shown) {
			printStatus(status);
		}
	});

	return { show: () => printStatus(control.status()), stop };
}

// Reads the keys until the input closes. A key is matched against the status
// at its press, so it acts only where the key line offers it.
export async function readConsoleKeys(io: ConsoleIo): Promise<void> {
	for (;;) {
		const pressed = await readKeys(io.terminal, (key) => keysFor(io.control.status()).find((row) => row.key === keyName(key)));

		if (pressed === undefined) {
			return;
		}

		await pressed.now.press(io);
	}
}
