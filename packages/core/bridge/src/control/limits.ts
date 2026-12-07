// The turn count and the spending limits set for one session, held in memory
// over the config file's values. docs/design/core/bridge-window/limits.md has
// the design.

import { z } from "zod";
import type { SpendLimit } from "../agents/spend.js";
import { COUNT_LIMIT, LIMITS, type Limits, UNSET } from "../config.js";
import { describeIssue } from "../errors.js";

export type LimitChanges = Partial<Record<SpendLimit, number>>;

export type SetLimitsResult =
	| { ok: true }
	| { ok: false; errors: string[] };

export interface SessionLimits {
	limits: () => Limits;
	setLimits: (changes: LimitChanges) => SetLimitsResult;
	useConfigValue: (name: SpendLimit) => void;
	setTurns: (turns: number) => SetLimitsResult;
	startRun: () => void;
	// Returns the turn count once the run's ended turns reach it.
	turnEnded: () => number | undefined;
}

// Nested under limits, so a refused value gets the message the config file
// gets for it.
const CHANGES = z.strictObject({
	limits: LIMITS.pick({ tokensPerTurn: true, tokensPerRun: true, costPerTurn: true, costPerRun: true }),
});

// A change with a refused value sets none of its values. Nothing writes the
// config file, so the next start of the bridge reads its values again.
export function sessionLimits(config: Limits): SessionLimits {
	const overrides: LimitChanges = {};
	// The turns the run has ended, and how many it had ended when the turn
	// count was set, so the count starts from the turn in progress.
	let turns = UNSET;
	let ended = 0;
	let from = 0;

	const setLimits = (changes: LimitChanges): SetLimitsResult => {
		const parsed = CHANGES.safeParse({ limits: changes });

		if (!parsed.success) {
			return { ok: false, errors: parsed.error.issues.flatMap((issue) => describeIssue(issue, "limits")) };
		}

		// The parsed value fills in the limits the change leaves out, so the
		// change itself is what applies.
		Object.entries(changes).filter(([, value]) => value !== undefined).forEach(([name, value]) => {
			overrides[name as SpendLimit] = value;
		});

		return { ok: true };
	};

	const useConfigValue = (name: SpendLimit): void => {
		delete overrides[name];
	};

	const setTurns = (count: number): SetLimitsResult => {
		const parsed = COUNT_LIMIT.safeParse(count);

		if (!parsed.success) {
			return { ok: false, errors: parsed.error.issues.flatMap((issue) => describeIssue(issue, "turns")) };
		}

		turns = count;
		from = ended;

		return { ok: true };
	};

	// Each run counts the turn count again from its start.
	const startRun = (): void => {
		ended = 0;
		from = 0;
	};

	const turnEnded = (): number | undefined => {
		ended += 1;

		return turns !== UNSET && ended - from >= turns ? turns : undefined;
	};

	return { limits: () => ({ ...config, ...overrides }), setLimits, useConfigValue, setTurns, startRun, turnEnded };
}
