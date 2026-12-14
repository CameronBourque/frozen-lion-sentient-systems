// Which control calls act now, and why each other one doesn't, from the
// session, the connection, the run's phase, the setup, and the sign-in.
// docs/design/core/bridge-window/control/actions.md has the design.

import type { RunPhase, RunStatus } from "./runs.js";

export type ActionName = "connect" | "main-menu" | "start" | "stop" | "pause" | "resume" | "limits" | "setup" | "sign-in" | "quit";

export type Action =
	| { acts: true }
	| { acts: false; reason: string };

export type Actions = Record<ActionName, Action>;

// What a control call that can refuse returns: ok, or each reason it refused,
// such as the action's reason or a value it can't take.
export type ControlResult =
	| { ok: true }
	| { ok: false; errors: string[] };

// What the actions depend on: the session, the connection, the run's phase,
// the setup, the sign-in, and why no run may start while a session limit is
// reached.
export type ActionState = Pick<RunStatus, "session" | "connection" | "phase" | "setup" | "signIn"> & { reached?: string };

const EVERY_PHASE: RunPhase[] = ["idle", "running", "paused", "stopping"];
const NO_RUN = "No run plays";
const RUN_PLAYS = "A run plays";
const STOPPING = "The run is stopping";
const CHECKING = "A setup is being checked";
const NO_SETUP = "No setup is applied";
const SIGNING_IN = "A sign-in is waiting";
const NO_CONNECTION = "No connection is chosen";

// phases are where the action acts. reasons name why it doesn't in a phase,
// and a phase with no reason gets STOPPING or NO_RUN. Only quit acts while
// launching, so an app that closes during the launch still stops the bridge.
// The setup, the runs, and the limits are the built-in agent's, since an MCP
// client plays its own turns. A start or a setup while a setup is checked
// would race it, and a start with no setup has nothing to play. A start at a
// session limit would stop at once. A setup check or a second sign-in while a
// sign-in waits would read or replace the tokens it is getting. A switch of
// the connection waits for both, so neither ends on the other connection.
const RULES: Record<ActionName, { phases: RunPhase[]; reasons: Partial<Record<RunPhase, string>>; whileLaunching?: true; agentOnly?: true; needsConnection?: true; notWhileChecking?: true; notWhileSigningIn?: true; needsSetup?: true; withinLimits?: true }> = {
	connect: { phases: ["idle"], reasons: { running: RUN_PLAYS, paused: RUN_PLAYS }, notWhileChecking: true, notWhileSigningIn: true },
	"main-menu": { phases: ["idle"], reasons: { running: RUN_PLAYS, paused: RUN_PLAYS }, needsConnection: true, notWhileChecking: true, notWhileSigningIn: true },
	start: { phases: ["idle"], reasons: { running: RUN_PLAYS, paused: RUN_PLAYS }, agentOnly: true, notWhileChecking: true, needsSetup: true, withinLimits: true },
	stop: { phases: ["running", "paused"], reasons: {} },
	pause: { phases: ["running"], reasons: { paused: "The run is paused" } },
	resume: { phases: ["paused"], reasons: { running: "The run isn't paused" } },
	limits: { phases: EVERY_PHASE, reasons: {}, agentOnly: true },
	setup: { phases: ["idle"], reasons: { running: RUN_PLAYS, paused: RUN_PLAYS }, agentOnly: true, notWhileChecking: true, notWhileSigningIn: true },
	"sign-in": { phases: ["idle"], reasons: { running: RUN_PLAYS, paused: RUN_PLAYS }, agentOnly: true, notWhileChecking: true, notWhileSigningIn: true },
	quit: { phases: EVERY_PHASE, reasons: {}, whileLaunching: true },
};

const SESSION_REASONS: Record<Exclude<RunStatus["session"], "ready">, string> = {
	launching: "The bridge is starting",
	quitting: "The bridge is quitting",
};

const NOT_AGENT_REASONS: Record<Exclude<RunStatus["connection"], "agent">, string> = {
	none: NO_CONNECTION,
	mcp: "The MCP client plays the turns",
};

function actionFor(name: ActionName, { session, connection, phase, setup, signIn, reached }: ActionState): Action {
	const { phases, reasons, whileLaunching, agentOnly, needsConnection, notWhileChecking, notWhileSigningIn, needsSetup, withinLimits } = RULES[name];

	if (session === "quitting" || (session === "launching" && whileLaunching !== true)) {
		return { acts: false, reason: SESSION_REASONS[session] };
	}

	if (connection !== "agent" && agentOnly === true) {
		return { acts: false, reason: NOT_AGENT_REASONS[connection] };
	}

	if (connection === "none" && needsConnection === true) {
		return { acts: false, reason: NO_CONNECTION };
	}

	if (!phases.includes(phase)) {
		return { acts: false, reason: reasons[phase] ?? (phase === "stopping" ? STOPPING : NO_RUN) };
	}

	if (setup === "checking" && notWhileChecking === true) {
		return { acts: false, reason: CHECKING };
	}

	if (signIn.state === "waiting" && notWhileSigningIn === true) {
		return { acts: false, reason: SIGNING_IN };
	}

	if (setup === "none" && needsSetup === true) {
		return { acts: false, reason: NO_SETUP };
	}

	return reached !== undefined && withinLimits === true ? { acts: false, reason: reached } : { acts: true };
}

export function actionsFor(state: ActionState): Actions {
	const names = Object.keys(RULES) as ActionName[];

	return Object.fromEntries(names.map((name) => [name, actionFor(name, state)])) as Actions;
}
