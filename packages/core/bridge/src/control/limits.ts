// The spending limits set for one session, held in memory over the config
// file's values. docs/design/core/bridge-window/limits.md has the design.

import { z } from "zod";
import type { SpendLimit } from "../agents/spend.js";
import { LIMITS, type Limits } from "../config.js";
import { describeIssue } from "../errors.js";

export type LimitChanges = Partial<Record<SpendLimit, number>>;

export type SetLimitsResult =
	| { ok: true }
	| { ok: false; errors: string[] };

export interface SessionLimits {
	limits: () => Limits;
	setLimits: (changes: LimitChanges) => SetLimitsResult;
	useConfigValue: (name: SpendLimit) => void;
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

	return { limits: () => ({ ...config, ...overrides }), setLimits, useConfigValue };
}
