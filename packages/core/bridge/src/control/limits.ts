// Session limits: docs/design/core/bridge-window/control/limits.md

import { z } from "zod";
import { SPEND_LIMIT_NAMES, type Spend, noSpend } from "../agents/spend.js";
import { LIMITS, type Limits } from "../config.js";
import { describeIssues } from "../errors.js";
import type { Settings } from "../settings.js";
import { UNSET, reachesLimit } from "../unset.js";
import type { ControlResult } from "./actions.js";
import type { SessionStore } from "./session-store.js";

export const LIMIT_NAMES = ["turnsPerSession", ...SPEND_LIMIT_NAMES] as const;

export type LimitName = typeof LIMIT_NAMES[number];

export type LimitChanges = Partial<Pick<Limits, LimitName>>;

export type SessionLimit = "turnsPerSession" | "tokensPerSession" | "costPerSession";

const SESSION_LIMITS: SessionLimit[] = ["turnsPerSession", "tokensPerSession", "costPerSession"];

export interface LimitsStatus {
	values: Record<LimitName, number>;
	counted: Record<SessionLimit, number>;
	overrides: LimitName[];
}

export interface SessionLimits {
	limits: () => Limits;
	spend: Spend;
	setLimits: (changes: LimitChanges, options: { save: boolean }) => ControlResult;
	useConfigValue: (name: LimitName) => void;
	turnEnded: () => string | undefined;
	reached: () => string | undefined;
	status: () => LimitsStatus;
}

export interface LimitsContext {
	store: SessionStore;
	limits: SessionLimits;
}

export interface LimitsCalls {
	setLimits: (changes: LimitChanges, options: { save: boolean }) => ControlResult;
	useConfigValue: (name: LimitName) => void;
}

// Nested under limits, so a refused value gets the config file's message.
const CHANGES = z.strictObject({
	limits: LIMITS.pick(Object.fromEntries(LIMIT_NAMES.map((name) => [name, true])) as Record<LimitName, true>),
});

const REACHED_TEXT: Record<SessionLimit, (limit: number) => string> = {
	turnsPerSession: (limit) => `The session played its turn count of ${limit}`,
	tokensPerSession: (limit) => `The session reached its token limit of ${limit}`,
	costPerSession: (limit) => `The session reached its cost limit of $${limit}`,
};

function isSessionLimit(name: LimitName): name is SessionLimit {
	return (SESSION_LIMITS as LimitName[]).includes(name);
}

// A change with a refused value sets none of its values.
export function sessionLimits(settings: Pick<Settings, "config" | "save">): SessionLimits {
	const config = (): Limits => settings.config.limits;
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
		const set = overrides[name] ?? config()[name];

		return set === UNSET || !isSessionLimit(name) ? set : from[name] + set;
	};

	const values = (): Record<LimitName, number> => Object.fromEntries(LIMIT_NAMES.map((name) => [name, value(name)])) as Record<LimitName, number>;

	const limits = (): Limits => ({ ...config(), ...values() });

	const setLimits = (changes: LimitChanges, { save }: { save: boolean }): ControlResult => {
		const parsed = CHANGES.safeParse({ limits: changes });

		if (!parsed.success) {
			return { ok: false, errors: describeIssues(parsed.error, "limits") };
		}

		// The parse fills in what the change leaves out, so apply the change.
		const names = LIMIT_NAMES.filter((name) => changes[name] !== undefined);

		if (save) {
			settings.save("limits", changes);
		}

		names.forEach((name) => {
			if (save) {
				delete overrides[name];
			} else {
				overrides[name] = changes[name];
			}

			startCount(name);
		});

		return { ok: true };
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

	return { limits, spend, setLimits, useConfigValue, turnEnded, reached, status };
}

export function limitsCalls({ store, limits }: LimitsContext): LimitsCalls {
	const apply = (name: "limits" | "use-config-value", change: () => ControlResult): ControlResult => {
		const action = store.status().actions[name];
		const result = action.acts ? change() : { ok: false as const, errors: [action.reason] };

		if (result.ok) {
			store.refresh();
		}

		return result;
	};

	const setLimits: LimitsCalls["setLimits"] = (changes, options) => apply("limits", () => limits.setLimits(changes, options));

	const useConfigValue = (name: LimitName): void => {
		apply("use-config-value", () => {
			limits.useConfigValue(name);

			return { ok: true };
		});
	};

	return { setLimits, useConfigValue };
}
