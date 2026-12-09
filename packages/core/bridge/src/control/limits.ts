// The limits for one session, held in memory over the config file's values,
// and what the session has counted toward them since the bridge started.
// docs/design/core/bridge-window/limits.md has the design.

import { z } from "zod";
import { SPEND_LIMIT_NAMES, type Spend, type SpendLimit, type SpendLimits, noSpend, reachesLimit } from "../agents/spend.js";
import { COUNT_LIMIT, LIMITS, type Limits, UNSET } from "../config.js";
import { describeIssues } from "../errors.js";

export type LimitChanges = Partial<SpendLimits>;

// The config file has no turn count, so its config value is no count.
export type LimitName = SpendLimit | "turns";

// The limits that count over the session rather than one turn.
export type SessionLimit = "turns" | "tokensPerSession" | "costPerSession";

const SESSION_LIMITS: SessionLimit[] = ["turns", "tokensPerSession", "costPerSession"];

export type SetLimitsResult =
	| { ok: true }
	| { ok: false; errors: string[] };

// values holds each limit that applies, -1 for none. A session limit's value is
// the count it stops at, which is its counted value when it took effect plus
// the value set, so 3 turns set after 5 reads 5 of 8.
export interface LimitsStatus {
	values: Record<LimitName, number>;
	counted: Record<SessionLimit, number>;
	overrides: LimitName[];
}

// spend is the session's, which the agent loop adds each model call to.
export interface SessionLimits {
	limits: () => Limits;
	spend: Spend;
	setLimits: (changes: LimitChanges) => SetLimitsResult;
	useConfigValue: (name: LimitName) => void;
	setTurns: (turns: number) => SetLimitsResult;
	// Returns why the session stops once the ended turns reach the turn count.
	turnEnded: () => string | undefined;
	// Why no run may start, while a session limit is reached.
	reached: () => string | undefined;
	status: () => LimitsStatus;
}

// Nested under limits, so a refused value gets the message the config file
// gets for it.
const CHANGES = z.strictObject({
	limits: LIMITS.pick(Object.fromEntries(SPEND_LIMIT_NAMES.map((name) => [name, true])) as Record<SpendLimit, true>),
});

// How each session limit reads once the session reaches it.
const REACHED_TEXT: Record<SessionLimit, (limit: number) => string> = {
	turns: (limit) => `The session reached its turn limit of ${limit}`,
	tokensPerSession: (limit) => `The session reached its token limit of ${limit}`,
	costPerSession: (limit) => `The session reached its cost limit of $${limit}`,
};

export function isSessionLimit(name: LimitName): name is SessionLimit {
	return (SESSION_LIMITS as LimitName[]).includes(name);
}

// A change with a refused value sets none of its values. Nothing writes the
// config file, so the next start of the bridge reads its values again. A
// session limit counts from when it takes effect: the config file's at the
// launch, and one set or reset later from then.
export function sessionLimits(config: Limits): SessionLimits {
	const overrides: LimitChanges = {};
	const spend = noSpend();
	let turns = UNSET;
	let played = 0;
	const from: Record<SessionLimit, number> = { turns: 0, tokensPerSession: 0, costPerSession: 0 };

	const counted = (): Record<SessionLimit, number> => ({ turns: played, tokensPerSession: spend.tokens, costPerSession: spend.cost });

	const startCount = (name: LimitName): void => {
		if (isSessionLimit(name)) {
			from[name] = counted()[name];
		}
	};

	const setValue = (name: LimitName): number => name === "turns" ? turns : { ...config, ...overrides }[name];

	const value = (name: LimitName): number => {
		const set = setValue(name);

		return set === UNSET || !isSessionLimit(name) ? set : from[name] + set;
	};

	const values = (): Record<LimitName, number> => Object.fromEntries([...SPEND_LIMIT_NAMES, "turns"].map((name) => [name, value(name as LimitName)])) as Record<LimitName, number>;

	const limits = (): Limits => ({ ...config, ...overrides, tokensPerSession: value("tokensPerSession"), costPerSession: value("costPerSession") });

	const setLimits = (changes: LimitChanges): SetLimitsResult => {
		const parsed = CHANGES.safeParse({ limits: changes });

		if (!parsed.success) {
			return { ok: false, errors: describeIssues(parsed.error, "limits") };
		}

		// The parsed value fills in the limits the change leaves out, so the
		// change itself is what applies.
		Object.entries(changes).filter(([, set]) => set !== undefined).forEach(([name, set]) => {
			overrides[name as SpendLimit] = set;
			startCount(name as SpendLimit);
		});

		return { ok: true };
	};

	const useConfigValue = (name: LimitName): void => {
		if (name === "turns") {
			turns = UNSET;
		} else {
			delete overrides[name];
		}

		startCount(name);
	};

	const setTurns = (count: number): SetLimitsResult => {
		const parsed = COUNT_LIMIT.safeParse(count);

		if (!parsed.success) {
			return { ok: false, errors: describeIssues(parsed.error, "turns") };
		}

		turns = count;
		startCount("turns");

		return { ok: true };
	};

	const reachedLimit = (name: SessionLimit): boolean => reachesLimit(counted()[name], value(name));

	const turnEnded = (): string | undefined => {
		played += 1;

		return reachedLimit("turns") ? REACHED_TEXT.turns(value("turns")) : undefined;
	};

	const reached = (): string | undefined => {
		const name = SESSION_LIMITS.find(reachedLimit);

		return name === undefined ? undefined : REACHED_TEXT[name](value(name));
	};

	const status = (): LimitsStatus => {
		const spendOverrides = SPEND_LIMIT_NAMES.filter((name) => overrides[name] !== undefined);

		return {
			values: values(),
			counted: counted(),
			overrides: turns === UNSET ? spendOverrides : ["turns", ...spendOverrides],
		};
	};

	return { limits, spend, setLimits, useConfigValue, setTurns, turnEnded, reached, status };
}
