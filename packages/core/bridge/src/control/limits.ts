// The limits for one session, held in memory over the config file's values,
// and what the session has counted toward them since the bridge started.
// docs/design/core/bridge-window/control/limits.md has the design.

import { z } from "zod";
import { SPEND_LIMIT_NAMES, type Spend, noSpend, reachesLimit } from "../agents/spend.js";
import { LIMITS, type Limits, UNSET } from "../config.js";
import { describeIssues } from "../errors.js";

// The limits that the window and the console set, in the order they show
// them. The others hold for every session the config file starts.
export const LIMIT_NAMES = ["turnsPerSession", ...SPEND_LIMIT_NAMES] as const;

export type LimitName = typeof LIMIT_NAMES[number];

export type LimitChanges = Partial<Pick<Limits, LimitName>>;

// The limits that count over the session rather than one turn.
export type SessionLimit = "turnsPerSession" | "tokensPerSession" | "costPerSession";

const SESSION_LIMITS: SessionLimit[] = ["turnsPerSession", "tokensPerSession", "costPerSession"];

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
	// The config file now holds these values, so they are the config values
	// and no longer overrides. Each keeps counting from when it was set.
	saved: (changes: LimitChanges) => void;
	useConfigValue: (name: LimitName) => void;
	// Returns why the session stops once the ended turns reach the turn count.
	turnEnded: () => string | undefined;
	// Why no run may start, while a session limit is reached.
	reached: () => string | undefined;
	status: () => LimitsStatus;
}

// Nested under limits, so a refused value gets the message the config file
// gets for it.
const CHANGES = z.strictObject({
	limits: LIMITS.pick(Object.fromEntries(LIMIT_NAMES.map((name) => [name, true])) as Record<LimitName, true>),
});

// How each session limit reads once the session reaches it.
const REACHED_TEXT: Record<SessionLimit, (limit: number) => string> = {
	turnsPerSession: (limit) => `The session played its turn count of ${limit}`,
	tokensPerSession: (limit) => `The session reached its token limit of ${limit}`,
	costPerSession: (limit) => `The session reached its cost limit of $${limit}`,
};

export function isSessionLimit(name: LimitName): name is SessionLimit {
	return (SESSION_LIMITS as LimitName[]).includes(name);
}

// A change with a refused value sets none of its values. Only a saved value
// reaches the config file, so the next start of the bridge reads the others
// from it again. A session limit counts from when it takes effect: the config
// file's at the launch, and one set or reset later from then.
export function sessionLimits(launched: Limits): SessionLimits {
	const config = { ...launched };
	const overrides: LimitChanges = {};
	const spend = noSpend();
	let played = 0;
	const from: Record<SessionLimit, number> = { turnsPerSession: 0, tokensPerSession: 0, costPerSession: 0 };

	const counted = (): Record<SessionLimit, number> => ({ turnsPerSession: played, tokensPerSession: spend.tokens, costPerSession: spend.cost });

	const startCount = (name: LimitName): void => {
		if (isSessionLimit(name)) {
			from[name] = counted()[name];
		}
	};

	const value = (name: LimitName): number => {
		const set = overrides[name] ?? config[name];

		return set === UNSET || !isSessionLimit(name) ? set : from[name] + set;
	};

	const values = (): Record<LimitName, number> => Object.fromEntries(LIMIT_NAMES.map((name) => [name, value(name)])) as Record<LimitName, number>;

	const limits = (): Limits => ({ ...config, ...values() });

	const setLimits = (changes: LimitChanges): SetLimitsResult => {
		const parsed = CHANGES.safeParse({ limits: changes });

		if (!parsed.success) {
			return { ok: false, errors: describeIssues(parsed.error, "limits") };
		}

		// The parsed value fills in the limits the change leaves out, so the
		// change itself is what applies.
		LIMIT_NAMES.filter((name) => changes[name] !== undefined).forEach((name) => {
			overrides[name] = changes[name];
			startCount(name);
		});

		return { ok: true };
	};

	const saved = (changes: LimitChanges): void => {
		LIMIT_NAMES.filter((name) => changes[name] !== undefined).forEach((name) => {
			config[name] = changes[name] as number;
			delete overrides[name];
		});
	};

	const useConfigValue = (name: LimitName): void => {
		delete overrides[name];
		startCount(name);
	};

	const reachedLimit = (name: SessionLimit): boolean => reachesLimit(counted()[name], value(name));

	const turnEnded = (): string | undefined => {
		played += 1;

		return reachedLimit("turnsPerSession") ? REACHED_TEXT.turnsPerSession(value("turnsPerSession")) : undefined;
	};

	const reached = (): string | undefined => {
		const name = SESSION_LIMITS.find(reachedLimit);

		return name === undefined ? undefined : REACHED_TEXT[name](value(name));
	};

	const status = (): LimitsStatus => ({
		values: values(),
		counted: counted(),
		overrides: LIMIT_NAMES.filter((name) => overrides[name] !== undefined),
	});

	return { limits, spend, setLimits, saved, useConfigValue, turnEnded, reached, status };
}
