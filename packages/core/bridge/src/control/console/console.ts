// The console's status lines and keys over the control layer, the same one the
// window drives. docs/design/core/bridge-window/console.md has the design.

import { reachesLimit } from "../../agents/spend.js";
import { UNSET } from "../../config.js";
import type { ConsoleOutput } from "../../console-output.js";
import { type Ask, type AskText, type Key, type Terminal, readKeys } from "../../model/menu.js";
import type { PickOptions } from "../../model/picker.js";
import type { SetupChoice } from "../../model/setup.js";
import { dollars, tokenCount } from "./amounts.js";
import { openLimits } from "./limits-menu.js";
import type { PickOutcome } from "./pick-setup.js";
import type { ActionName } from "../actions.js";
import type { Control, RunPhase, RunStatus } from "../runs.js";

// ask and askText ask a menu and a line of text in the terminal. pickSetup
// walks the picker and applies its choice. showStatus prints the status lines
// again. exitAtOnce exits with no wait for the Lua command in progress.
export interface ConsoleIo {
	control: Pick<Control, "start" | "stop" | "pause" | "resume" | "quit" | "status" | "onStatus" | "setLimits" | "useConfigValue">;
	terminal: Terminal;
	ask: Ask;
	askText: AskText;
	pickSetup: (options: Partial<PickOptions>) => Promise<PickOutcome>;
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
	return model === undefined || mode === undefined || mode === "end-turn-only" ? undefined : { mode, ...model };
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

const PHASES: Record<RunPhase, string> = {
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

// A key for one or more control calls acts as the first call whose action
// acts, so Space pauses a run that plays and resumes a paused one.
const onAction = (...calls: KeyCall[]) => (status: RunStatus): KeyPress | undefined => calls.find(({ action }) => status.actions[action].acts);

// key names the key as readline does, with a ctrl+ before it when Ctrl is
// held, and shown names it on the key line when the two differ. acts gives
// what a press does in the status, or undefined where the key doesn't act: the
// key line offers it only where it acts, and the reader passes over it
// elsewhere. A key that asks waits, so its menu gets the keys. Enter and
// Ctrl+C are the console's own, with no action in the status.
const KEYS: { key: string; shown?: string; acts: (status: RunStatus) => KeyPress | undefined }[] = [
	{ key: "s", acts: onAction({ action: "start", label: "Start", press: ({ control }) => control.start() }) },
	{ key: "x", acts: onAction({ action: "stop", label: "Stop", press: ({ control }) => void control.stop("x was pressed") }) },
	{ key: "space", acts: onAction({ action: "pause", label: "Pause", press: ({ control }) => control.pause() }, { action: "resume", label: "Resume", press: ({ control }) => control.resume() }) },
	{ key: "e", acts: onAction({ action: "setup", label: "Setup", press: editSetup }) },
	{ key: "l", acts: onAction({ action: "limits", label: "Limits", press: showLimits }) },
	{ key: "return", shown: "enter", acts: () => ({ label: "Status", press: ({ showStatus }) => showStatus() }) },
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

// A setup that is checked shows in place of the idle phase, since no start
// acts until the check ends.
function phaseName({ phase, setup }: RunStatus): string {
	return setup === "checking" ? "checking setup" : PHASES[phase];
}

function statusLine(status: RunStatus): string {
	const { turn, limits } = status;
	const parts = [
		"Sentient Systems",
		agentName(status),
		phaseName(status),
		turn === undefined ? undefined : `turn ${turn}`,
		limits.values.turnsPerSession === UNSET ? undefined : `${limits.counted.turnsPerSession} of ${limits.values.turnsPerSession} turns`,
	];

	return parts.filter((part) => part !== undefined).join("   ");
}

// The cost shows once there is one or a limit for it, since a model with no
// price never counts a dollar.
function spendLine(status: RunStatus): string {
	const { counted, values } = status.limits;
	const parts = [againstLimit(counted.tokensPerSession, values.tokensPerSession, tokenCount, " tokens")];

	if (counted.costPerSession > 0 || values.costPerSession !== UNSET) {
		parts.push(againstLimit(counted.costPerSession, values.costPerSession, dollars, ""));
	}

	return `Session spend: ${parts.join(", ")}`;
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

// What a change prints the status lines again for: the agents, the phase,
// and the keys that act. A new turn, a turn that ends, or a model call prints
// nothing, since the log lines already name each turn, and Enter prints them
// on demand.
const shownState = (status: RunStatus): string => [agentName(status), phaseName(status), ...keyLines(status)].join("\n");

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

// Reads the keys until the input closes. A key is matched against the status
// at its press, so it acts only where the key line offers it. The status lines
// print first, since the run waits idle and nothing else would show the keys.
export async function readConsoleKeys(io: ConsoleIo): Promise<void> {
	io.showStatus();

	for (;;) {
		const pressed = await readKeys(io.terminal, (key) => keysFor(io.control.status()).find((row) => row.key === keyName(key)));

		if (pressed === undefined) {
			return;
		}

		await pressed.now.press(io);
	}
}
