// The console's status lines over the control layer, the same one the window
// shows. docs/design/core/bridge-window/console.md has the design.

import { reachesLimit } from "../agents/spend.js";
import { UNSET } from "../config.js";
import type { Control, RunPhase, RunStatus } from "./runs.js";

const PHASES: Record<RunPhase, string> = {
	setup: "setting up",
	idle: "idle",
	running: "running",
	stopping: "stopping",
};

const tokens = (count: number): string => count.toLocaleString("en-US");
const dollars = (cost: number): string => `$${cost.toFixed(2)}`;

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
	const parts = [againstLimit(spend.tokens, spending.tokensPerRun, tokens, " tokens")];

	if (spend.cost > 0 || spending.costPerRun !== UNSET) {
		parts.push(againstLimit(spend.cost, spending.costPerRun, dollars, ""));
	}

	return `Run spend: ${parts.join(", ")}`;
}

function statusLines(status: RunStatus): string[] {
	return [statusLine(status), spendLine(status)];
}

// Prints the status lines on each change but the spend, so each model call
// doesn't print them again. Returns a call that stops it.
export function showStatus(control: Pick<Control, "onStatus">, write: (text: string) => void): () => void {
	let shown: string | undefined;

	return control.onStatus((status) => {
		const key = JSON.stringify({ ...status, spend: undefined });

		if (key !== shown) {
			shown = key;
			write(`\n${statusLines(status).join("\n")}\n\n`);
		}
	});
}
