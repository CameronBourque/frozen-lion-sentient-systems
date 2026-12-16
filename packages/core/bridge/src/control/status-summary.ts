// What the front ends show of the status, as parts that each one lays out. The
// bridge window's page bundles it, so it imports only modules with no imports.
// docs/design/core/bridge-window/control/status-summary.md has the design.

import { runModeLabel } from "../model/run-modes.js";
import { UNSET, reachesLimit } from "../unset.js";
import type { SessionLimit } from "./limits.js";
import type { Connection, RunStatus } from "./runs.js";

// played is what the session counted toward the limit. limit is the count it
// stops at, and undefined when none is set.
export interface LimitPart {
	name: SessionLimit;
	played: number;
	limit: number | undefined;
	reached: boolean;
}

// The setup that the next start plays: none yet, turns ended with no model, or
// the model with its provider, its run mode's label, and its effort.
export type SetupPart =
	| { kind: "none" }
	| { kind: "end-turn-only" }
	| { kind: "model"; id: string; provider: string; runMode: string; effort: string };

// A link that can't be reached: the game while its tuner is disconnected, or
// the model while a failed call waits to be made again. held says a pause
// holds that call until the resume.
export type LinkPart =
	| { link: "game" }
	| { link: "model"; reason: string; nextCall: string; held: boolean };

// connection says who plays the turns, and links which links are down, the
// game first. agents names the built-in agent's model. turn is undefined until
// a turn signal names one. limits holds a part for each session limit that
// shows, in the order the front ends show them.
export interface StatusSummary {
	connection: Connection;
	links: LinkPart[];
	agents: string;
	phase: string;
	turn: number | undefined;
	limits: LimitPart[];
	setup: SetupPart;
}

// Each session limit, and whether it shows. The cost shows once there is one
// or a limit for it, since a model with no price never counts a dollar.
const PARTS: { name: SessionLimit; shows: (part: LimitPart) => boolean }[] = [
	{ name: "turnsPerSession", shows: () => true },
	{ name: "tokensPerSession", shows: () => true },
	{ name: "costPerSession", shows: ({ played, limit }) => played > 0 || limit !== undefined },
];

// Agents play with a model, end each turn with no model, or don't play.
function agentsName({ mode, model }: RunStatus): string {
	if (mode === "end-turn-only") {
		return "end turn only";
	}

	return model?.id ?? "no model";
}

// A status names a model only once a setup that plays one is applied.
function setupPart({ mode, model }: RunStatus): SetupPart {
	if (mode === "end-turn-only") {
		return { kind: "end-turn-only" };
	}

	if (mode === undefined || model === undefined) {
		return { kind: "none" };
	}

	return { kind: "model", id: model.id, provider: model.provider, runMode: runModeLabel(mode), effort: model.effort };
}

function linkParts({ game, modelWait, phase }: RunStatus): LinkPart[] {
	const gameDown: LinkPart[] = game === "disconnected" ? [{ link: "game" }] : [];
	const modelDown: LinkPart[] = modelWait === undefined ? [] : [{ link: "model", ...modelWait, held: phase === "paused" }];

	return [...gameDown, ...modelDown];
}

function limitPart({ limits }: RunStatus, name: SessionLimit): LimitPart {
	const played = limits.counted[name];
	const value = limits.values[name];

	return { name, played, limit: value === UNSET ? undefined : value, reached: reachesLimit(played, value) };
}

// What each front end says of a link that is down. The model's reason is the
// call's error, which may end in a period, and its time is in the local time
// format.
export function linkText(part: LinkPart): string {
	if (part.link === "game") {
		return "Can't reach the game. The bridge connects again once the game is running.";
	}

	const reason = part.reason.replace(/\.$/u, "");
	const time = new Date(part.nextCall).toLocaleTimeString();

	return part.held ? `${reason}. Calling again after Resume, at ${time} at the earliest.` : `${reason}. Calling again at ${time}.`;
}

export function summarize(status: RunStatus): StatusSummary {
	return {
		connection: status.connection,
		links: linkParts(status),
		agents: agentsName(status),
		// A setup that is checked shows in place of the idle phase, since no
		// start acts until the check ends.
		phase: status.setup === "checking" ? "checking setup" : status.phase,
		turn: status.turn,
		limits: PARTS.flatMap(({ name, shows }) => {
			const part = limitPart(status, name);

			return shows(part) ? [part] : [];
		}),
		setup: setupPart(status),
	};
}
