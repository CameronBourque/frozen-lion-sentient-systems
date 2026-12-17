// Actions: docs/design/core/bridge-window/control/actions.md

import type { When } from "./commands/command.js";
import { COMMANDS } from "./commands/list.js";
import type { SessionStatus } from "./session-store.js";

export type ActionName = (typeof COMMANDS)[number]["name"];

export type Action =
	| { acts: true }
	| { acts: false; reason: string };

export type Actions = Record<ActionName, Action>;

export type ControlResult =
	| { ok: true }
	| { ok: false; errors: string[] };

export type ActionState = Pick<SessionStatus, "session" | "connection" | "phase" | "setup" | "signIn"> & { reached?: string };

const NO_RUN = "No run plays";
const STOPPING = "The run is stopping";
const CHECKING = "A setup is being checked";
const NO_SETUP = "No setup is applied";
const SIGNING_IN = "A sign-in is waiting";
const NO_CONNECTION = "No connection is chosen";

const SESSION_REASONS: Record<Exclude<SessionStatus["session"], "ready">, string> = {
	launching: "The bridge is starting",
	quitting: "The bridge is quitting",
};

const NOT_AGENT_REASONS: Record<Exclude<SessionStatus["connection"], "agent">, string> = {
	none: NO_CONNECTION,
	mcp: "The MCP client plays the turns",
};

function actionFor({ phases, reasons = {}, whileLaunching, agentOnly, needsConnection, notWhileChecking, notWhileSigningIn, needsSetup, withinLimits }: When, { session, connection, phase, setup, signIn, reached }: ActionState): Action {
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
	return Object.fromEntries(COMMANDS.map(({ name, when }) => [name, actionFor(when, state)])) as Actions;
}
