// What the front ends show of the status, as parts that each one lays out. The
// bridge window's page bundles it, so it imports only modules with no imports.
// docs/design/core/bridge-window/control/status-summary.md has the design.

import { UNSET, reachesLimit } from "../unset.js";
import type { SessionLimit } from "./limits.js";
import type { RunStatus } from "./runs.js";

// played is what the session counted toward the limit. limit is the count it
// stops at, and undefined when none is set.
export interface LimitPart {
	name: SessionLimit;
	played: number;
	limit: number | undefined;
	reached: boolean;
}

// agents names who plays the turns. turn is undefined until a turn signal
// names one. limits holds a part for each session limit that shows, in the
// order the front ends show them.
export interface StatusSummary {
	agents: string;
	phase: string;
	turn: number | undefined;
	limits: LimitPart[];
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

function limitPart({ limits }: RunStatus, name: SessionLimit): LimitPart {
	const played = limits.counted[name];
	const value = limits.values[name];

	return { name, played, limit: value === UNSET ? undefined : value, reached: reachesLimit(played, value) };
}

export function summarize(status: RunStatus): StatusSummary {
	return {
		agents: agentsName(status),
		// A setup that is checked shows in place of the idle phase, since no
		// start acts until the check ends.
		phase: status.setup === "checking" ? "checking setup" : status.phase,
		turn: status.turn,
		limits: PARTS.flatMap(({ name, shows }) => {
			const part = limitPart(status, name);

			return shows(part) ? [part] : [];
		}),
	};
}
