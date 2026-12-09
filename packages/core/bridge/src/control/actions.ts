// Which control calls act now, and why each other one doesn't, from the session
// and the run's phase. docs/design/core/bridge-window/control.md has the
// design.

import type { BridgeSession, RunPhase } from "./runs.js";

export type ActionName = "start" | "stop" | "pause" | "resume" | "limits" | "quit";

export type Action =
	| { acts: true }
	| { acts: false; reason: string };

export type Actions = Record<ActionName, Action>;

const EVERY_PHASE: RunPhase[] = ["setup", "idle", "running", "paused", "stopping"];
const NO_RUN = "No run plays";
const STOPPING = "The run is stopping";

// phases are where the action acts. reasons name why it doesn't in a phase,
// and a phase with no reason gets STOPPING or NO_RUN. Only quit acts while
// launching, so an app that closes during the launch still stops the bridge.
const RULES: Record<ActionName, { phases: RunPhase[]; reasons: Partial<Record<RunPhase, string>>; whileLaunching?: true }> = {
	start: { phases: ["setup", "idle"], reasons: { running: "A run plays", paused: "A run plays" } },
	stop: { phases: ["running", "paused"], reasons: {} },
	pause: { phases: ["running"], reasons: { paused: "The run is paused" } },
	resume: { phases: ["paused"], reasons: { running: "The run isn't paused" } },
	limits: { phases: EVERY_PHASE, reasons: {} },
	quit: { phases: EVERY_PHASE, reasons: {}, whileLaunching: true },
};

const SESSION_REASONS: Record<Exclude<BridgeSession, "ready">, string> = {
	launching: "The bridge is starting",
	quitting: "The bridge is quitting",
};

function actionFor(name: ActionName, session: BridgeSession, phase: RunPhase): Action {
	const { phases, reasons, whileLaunching } = RULES[name];

	if (session === "quitting" || (session === "launching" && whileLaunching !== true)) {
		return { acts: false, reason: SESSION_REASONS[session] };
	}

	if (phases.includes(phase)) {
		return { acts: true };
	}

	return { acts: false, reason: reasons[phase] ?? (phase === "stopping" ? STOPPING : NO_RUN) };
}

export function actionsFor(session: BridgeSession, phase: RunPhase): Actions {
	const names = Object.keys(RULES) as ActionName[];

	return Object.fromEntries(names.map((name) => [name, actionFor(name, session, phase)])) as Actions;
}
