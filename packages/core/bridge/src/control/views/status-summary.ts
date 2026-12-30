// Status summary: docs/design/core/bridge-window/control/status-summary.md

import { runModeLabel } from "../../model/run-modes.js";
import { UNSET, reachesLimit } from "../../unset.js";
import type { SessionLimit } from "../limits.js";
import type { Connection, SessionStatus } from "../session-store.js";
import { agentLabel } from "./agent-label.js";

export interface LimitPart {
	name: SessionLimit;
	played: number;
	limit: number | undefined;
	reached: boolean;
}

export type SetupPart =
	| { kind: "none" }
	| { kind: "end-turn-only" }
	| { kind: "model"; id: string; provider: string; runMode: string; effort: string };

export type LinkPart =
	| { link: "game" }
	| { link: "model"; agent: string; reason: string; nextCall: string; held: boolean };

export interface StatusSummary {
	connection: Connection;
	links: LinkPart[];
	agents: string;
	phase: string;
	turn: number | undefined;
	limits: LimitPart[];
	setup: SetupPart;
}

const PARTS: { name: SessionLimit; shows: (part: LimitPart) => boolean }[] = [
	{ name: "turnsPerSession", shows: () => true },
	{ name: "tokensPerSession", shows: () => true },
	{ name: "costPerSession", shows: ({ played, limit }) => played > 0 || limit !== undefined },
];

function agentsName({ mode, model }: SessionStatus): string {
	if (mode === "end-turn-only") {
		return "end turn only";
	}

	return model?.id ?? "no model";
}

function setupPart({ mode, model }: SessionStatus): SetupPart {
	if (mode === "end-turn-only") {
		return { kind: "end-turn-only" };
	}

	if (mode === undefined || model === undefined) {
		return { kind: "none" };
	}

	return { kind: "model", id: model.id, provider: model.provider, runMode: runModeLabel(mode), effort: model.effort };
}

function linkParts({ game, modelWaits, phase }: SessionStatus): LinkPart[] {
	const gameDown: LinkPart[] = game === "disconnected" ? [{ link: "game" }] : [];
	const modelDown = modelWaits.map((wait): LinkPart => ({ link: "model", agent: agentLabel(wait), reason: wait.reason, nextCall: wait.nextCall, held: phase === "paused" }));

	return [...gameDown, ...modelDown];
}

function limitPart({ limits }: SessionStatus, name: SessionLimit): LimitPart {
	const played = limits.counted[name];
	const value = limits.values[name];

	return { name, played, limit: value === UNSET ? undefined : value, reached: reachesLimit(played, value) };
}

// The model's reason is the call's error, which may end in a period.
export function linkText(part: LinkPart): string {
	if (part.link === "game") {
		return "Can't reach the game. The bridge connects again once the game is running.";
	}

	const failure = `${part.agent}: ${part.reason.replace(/\.$/u, "")}`;
	const time = new Date(part.nextCall).toLocaleTimeString();

	return part.held ? `${failure}. Calling again after Resume, at ${time} at the earliest.` : `${failure}. Calling again at ${time}.`;
}

export function summarize(status: SessionStatus): StatusSummary {
	return {
		connection: status.connection,
		links: linkParts(status),
		agents: agentsName(status),
		phase: status.setup === "checking" ? "checking setup" : status.phase,
		turn: status.turn,
		limits: PARTS.flatMap(({ name, shows }) => {
			const part = limitPart(status, name);

			return shows(part) ? [part] : [];
		}),
		setup: setupPart(status),
	};
}
