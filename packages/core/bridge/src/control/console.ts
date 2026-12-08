// The console's status lines and keys over the control layer, the same one the
// window drives. docs/design/core/bridge-window/console.md has the design.

import { reachesLimit } from "../agents/spend.js";
import { UNSET } from "../config.js";
import type { ConsoleOutput } from "../console-output.js";
import { type Ask, type AskText, type Key, type Terminal, readKeys } from "../model/menu.js";
import { dollars, tokenCount } from "./amounts.js";
import { openLimits } from "./limits-menu.js";
import type { Control, RunPhase, RunStatus } from "./runs.js";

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

// The console reads keys, and the bridge stays open between runs, only in a
// terminal. --turns plays one run for a script or a live test, and with --mcp
// the MCP client plays, so no run starts.
export function readsKeys(terminal: boolean, started: { turns: number | undefined; mcp: boolean }): boolean {
	return terminal && started.turns === undefined && !started.mcp;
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

function togglePause({ control }: ConsoleIo): void {
	if (control.status().phase === "paused") {
		control.resume();
	} else {
		control.pause();
	}
}

const PHASES: Record<RunPhase, string> = {
	setup: "setting up",
	idle: "idle",
	running: "running",
	paused: "paused",
	stopping: "stopping",
};

const EVERY_PHASE = Object.keys(PHASES) as RunPhase[];
// The picker reads the keys while a model is chosen, so the console's own
// keys, all but Ctrl+C, act only after setup.
const AFTER_SETUP = EVERY_PHASE.filter((phase) => phase !== "setup");
const RUN_PLAYS: RunPhase[] = ["running", "paused"];

// key names the key as readline does, with a ctrl+ before it when Ctrl is
// held, and shown names it on the key line when the two differ. A key acts
// only in its phases: the key line offers it there, and the reader passes over
// it elsewhere. label names what a press does in the phase, since the key line
// prints again only when the phase changes. A key with no label stays off the
// key line. A key that asks waits, so its menu gets the keys, and a stop in
// progress still takes q and Ctrl+C.
const KEYS: { key: string; shown?: string; phases: RunPhase[]; label?: (phase: RunPhase) => string; press: (io: ConsoleIo) => Promise<void> | void }[] = [
	{ key: "s", phases: ["idle"], label: () => "Start", press: startRun },
	{ key: "x", phases: RUN_PLAYS, label: () => "Stop", press: ({ control }) => {
		void control.stop("x was pressed");
	} },
	{ key: "space", phases: RUN_PLAYS, label: (phase) => phase === "paused" ? "Resume" : "Pause", press: togglePause },
	{ key: "l", phases: AFTER_SETUP, label: () => "Limits", press: showLimits },
	{ key: "return", shown: "enter", phases: AFTER_SETUP, label: () => "Status", press: ({ showStatus }) => showStatus() },
	{ key: "q", phases: AFTER_SETUP, label: () => "Quit", press: ({ control }) => {
		void control.quit("q was pressed");
	} },
	{ key: "ctrl+c", phases: EVERY_PHASE, press: interrupt },
];

const keyName = (key: Key | undefined): string => `${key?.ctrl === true ? "ctrl+" : ""}${key?.name ?? ""}`;

const keysFor = (phase: RunPhase): typeof KEYS => KEYS.filter(({ phases }) => phases.includes(phase));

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

// The keys that act in the phase, after a blank line, or nothing in a phase
// with none.
function keyLines(phase: RunPhase): string[] {
	const keys = keysFor(phase).flatMap(({ key, shown, label }) => label === undefined ? [] : [`[${shown ?? key}] ${label(phase)}`]);

	return keys.length === 0 ? [] : ["", keys.join("   ")];
}

function statusLines(status: RunStatus): string[] {
	return [statusLine(status), spendLine(status), ...keyLines(status.phase)];
}

// Prints the status lines when the phase changes, which changes what the keys
// do. A new turn, a turn that ends, or a model call prints nothing, since the
// log lines already name each turn, and Enter prints them on demand. They
// print through the console output, so a menu holds them.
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

// Reads the keys until the input closes. A key is matched against the phase
// at its press, so it acts only where the key line offers it.
export async function readConsoleKeys(io: ConsoleIo): Promise<void> {
	for (;;) {
		const pressed = await readKeys(io.terminal, (key) => keysFor(io.control.status().phase).find((row) => row.key === keyName(key)));

		if (pressed === undefined) {
			return;
		}

		await pressed.press(io);
	}
}
