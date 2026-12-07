// The console's status lines and keys over the control layer, the same one the
// window drives. docs/design/core/bridge-window/console.md has the design.

import { reachesLimit } from "../agents/spend.js";
import { UNSET } from "../config.js";
import type { ConsoleOutput } from "../console-output.js";
import { type Ask, type AskText, type Key, type Terminal, readKeys } from "../model/menu.js";
import { dollars, tokenCount } from "./amounts.js";
import { openLimits } from "./limits-menu.js";
import type { Control, RunPhase, RunStatus } from "./runs.js";

// ask and askText ask a menu and a line of text in the terminal. exitAtOnce
// exits with no wait for the Lua command in progress.
export interface ConsoleIo {
	control: Pick<Control, "start" | "stop" | "pause" | "resume" | "quit" | "status" | "onStatus" | "setLimits" | "setTurns" | "useConfigValue">;
	terminal: Terminal;
	ask: Ask;
	askText: AskText;
	exitAtOnce: () => void;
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

// Ctrl+C in the menu means what it means anywhere else in the console.
async function showLimits(io: ConsoleIo): Promise<void> {
	if (!await openLimits(io)) {
		interrupt(io);
	}
}

// Space plays a paused run on, and pauses any other, which does nothing
// unless a run plays.
function togglePause({ control }: ConsoleIo): void {
	if (control.status().phase === "paused") {
		control.resume();
	} else {
		control.pause();
	}
}

// key names the key, with a ctrl+ before it when Ctrl is held. label names
// what a press does now, from the status. A key with no label stays off the
// key line. A key that asks waits, so its menu gets the keys, and a stop in
// progress still takes q and Ctrl+C.
const KEYS: { key: string; label?: (status: RunStatus) => string; press: (io: ConsoleIo) => Promise<void> | void }[] = [
	{ key: "s", label: () => "Start", press: startRun },
	{ key: "x", label: () => "Stop", press: ({ control }) => {
		void control.stop("x was pressed");
	} },
	{ key: "space", label: ({ phase }) => phase === "paused" ? "Resume" : "Pause", press: togglePause },
	{ key: "l", label: () => "Limits", press: showLimits },
	{ key: "q", label: () => "Quit", press: ({ control }) => {
		void control.quit("q was pressed");
	} },
	{ key: "ctrl+c", press: interrupt },
];

const keyName = (key: Key | undefined): string => `${key?.ctrl === true ? "ctrl+" : ""}${key?.name ?? ""}`;

const PHASES: Record<RunPhase, string> = {
	setup: "setting up",
	idle: "idle",
	running: "running",
	paused: "paused",
	stopping: "stopping",
};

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

function keyLine(status: RunStatus): string {
	return KEYS.flatMap(({ key, label }) => label === undefined ? [] : [`[${key}] ${label(status)}`]).join("   ");
}

function statusLines(status: RunStatus): string[] {
	return [statusLine(status), spendLine(status), "", keyLine(status)];
}

// Prints the status lines on each change but the spend, so each model call
// doesn't print them again. They print through the console output, so a menu
// holds them. Returns a call that stops it.
export function showStatus(control: Pick<Control, "onStatus">, print: ConsoleOutput["print"]): () => void {
	let shown: string | undefined;

	return control.onStatus((status) => {
		const key = JSON.stringify({ ...status, spend: undefined });

		if (key !== shown) {
			shown = key;
			print(`\n${statusLines(status).join("\n")}\n`);
		}
	});
}

// Reads the keys until the input closes.
export async function readConsoleKeys(io: ConsoleIo): Promise<void> {
	for (;;) {
		const pressed = await readKeys(io.terminal, (key) => KEYS.find((row) => row.key === keyName(key)));

		if (pressed === undefined) {
			return;
		}

		await pressed.press(io);
	}
}
