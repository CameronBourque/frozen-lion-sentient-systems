// Config file: docs/design/core/bridge/settings.md

import type { streamText } from "ai";
import { type Document, isMap, isScalar, parseDocument } from "yaml";
import { z } from "zod";
import { describeIssues } from "./errors.js";
import { DEFAULT_LOG_LEVEL } from "./log.js";
import { LOG_LEVELS } from "./log-levels.js";
import { RUN_MODE_NAMES } from "./model/run-modes.js";
import { parseYaml } from "./files/yaml.js";
import { UNSET } from "./unset.js";

// Bump this when the format changes, and migrate older files when they load.
export const SCHEMA_VERSION = 2;

export const PROVIDER_NAMES = ["anthropic", "openai", "google", "xai"] as const;

export type Provider = typeof PROVIDER_NAMES[number];

export const KEY_VARIABLES: Record<Provider, string> = {
	anthropic: "ANTHROPIC_API_KEY",
	openai: "OPENAI_API_KEY",
	google: "GOOGLE_API_KEY",
	xai: "XAI_API_KEY",
};

// The first port after the two the game listens on, 4318 and 4319.
export const DEFAULT_MCP_PORT = 4320;

export const DEFAULT_JOURNAL_ENTRIES = 10;

const PROVIDER = z.strictObject({
	// The bridge warns about an empty key instead of exiting.
	apiKey: z.string().default(""),
});

// The AI SDK has its reasoning levels only as a type.
export type Effort = NonNullable<Parameters<typeof streamText>[0]["reasoning"]>;

// A record fails the type check when the SDK adds or drops a level.
const EFFORT_LEVELS: Record<Effort, true> = {
	"provider-default": true,
	none: true,
	minimal: true,
	low: true,
	medium: true,
	high: true,
	xhigh: true,
	max: true,
};

export const EFFORTS = Object.keys(EFFORT_LEVELS) as Effort[];

function numberOrUnset(unset: string, valid: (value: number) => boolean, what: string): z.ZodNumber {
	const error = `Write ${UNSET} for ${unset}, or ${what}, with no quotes`;

	return z.number({ error }).refine((value) => value === UNSET || valid(value), { error });
}

// A blank string was the unset price before, and older files hold it.
const PER_MILLION = z.preprocess(
	(value) => (value === "" ? UNSET : value),
	numberOrUnset("no price", (value) => Number.isFinite(value) && value >= 0, "a dollar amount of 0 or more"),
).default(UNSET);

const PRICE = z.strictObject({
	input: PER_MILLION,
	output: PER_MILLION,
	cacheRead: PER_MILLION,
	cacheWrite: PER_MILLION,
});

export type Price = z.infer<typeof PRICE>;

export const NO_PRICE: Price = { input: UNSET, output: UNSET, cacheRead: UNSET, cacheWrite: UNSET };

// The model's run mode, so keeping the model keeps how it pays.
const MODEL = z.strictObject({
	mode: z.enum(RUN_MODE_NAMES).default("api-key"),
	provider: z.union([z.literal(""), z.enum(PROVIDER_NAMES)]).default(""),
	id: z.string().default(""),
	effort: z.union([z.literal(""), z.enum(EFFORTS)]).default(""),
	price: PRICE.default(NO_PRICE),
});

export type ModelSetting = z.infer<typeof MODEL>;

const NO_MODEL: ModelSetting = { mode: "api-key", provider: "", id: "", effort: "", price: NO_PRICE };

// Only true saves the plan's tokens to disk.
const KEEP_PLAN_SIGN_IN = z.union([z.literal(""), z.boolean()], { error: 'Write true, false, or "" for not asked yet, with no quotes around true or false' }).default("");

export const CONNECTION_KINDS = ["agent", "mcp"] as const;

export type ConnectionKind = typeof CONNECTION_KINDS[number];

// Blank until first chosen, so the first launch asks on the Main menu.
const SAVED_CONNECTION = z.enum(["", ...CONNECTION_KINDS]).default("");

// A late-game turn moves many units and runs many cities.
export const DEFAULT_LIMITS = {
	retriesPerAction: 3,
	actionsPerTurn: 250,
	turnMinutes: 15,
	turnsPerSession: UNSET,
	tokensPerTurn: UNSET,
	tokensPerSession: UNSET,
	costPerTurn: UNSET,
	costPerSession: UNSET,
};

const COUNT_LIMIT = numberOrUnset("no limit", (value) => Number.isInteger(value) && value > 0, "a whole number above 0").default(UNSET);

const COST_LIMIT = numberOrUnset("no limit", (value) => Number.isFinite(value) && value > 0, "a dollar amount above 0").default(UNSET);

export const LIMITS = z.strictObject({
	retriesPerAction: z.int().min(0).default(DEFAULT_LIMITS.retriesPerAction),
	actionsPerTurn: z.int().min(1).default(DEFAULT_LIMITS.actionsPerTurn),
	turnMinutes: z.number().positive().default(DEFAULT_LIMITS.turnMinutes),
	turnsPerSession: COUNT_LIMIT,
	tokensPerTurn: COUNT_LIMIT,
	tokensPerSession: COUNT_LIMIT,
	costPerTurn: COST_LIMIT,
	costPerSession: COST_LIMIT,
});

export type Limits = z.infer<typeof LIMITS>;

// Strict objects, so a misspelled field is an error, not a default.
const CONFIG = z.strictObject({
	schemaVersion: z.literal(SCHEMA_VERSION),
	logLevel: z.enum(LOG_LEVELS).default(DEFAULT_LOG_LEVEL),
	providers: z.partialRecord(z.enum(PROVIDER_NAMES), PROVIDER).default({}),
	model: MODEL.default(NO_MODEL),
	keepPlanSignIn: KEEP_PLAN_SIGN_IN,
	connection: SAVED_CONNECTION,
	mcpPort: z.int().min(1).max(65535).default(DEFAULT_MCP_PORT),
	journalEntries: z.int().min(0).default(DEFAULT_JOURNAL_ENTRIES),
	limits: LIMITS.default(DEFAULT_LIMITS),
});

export type Config = z.infer<typeof CONFIG>;

export type ConfigResult =
	| { ok: true; config: Config }
	| { ok: false; errors: string[] };

// In place, so the comments around it stay.
function renameKey(document: Document, map: string, from: string, to: string): void {
	const node = document.get(map, true);
	const key = isMap(node) ? node.items.find((pair) => isScalar(pair.key) && pair.key.value === from)?.key : undefined;

	if (isScalar(key)) {
		key.value = to;
	}
}

// Version 1's run limits count over the session from version 2.
const MIGRATIONS: Record<number, (document: Document) => void> = {
	1: (document) => {
		renameKey(document, "limits", "tokensPerRun", "tokensPerSession");
		renameKey(document, "limits", "costPerRun", "costPerSession");
	},
};

// Text with no migration comes back as is, so parseConfig names the problem.
export function migrateConfig(text: string): string {
	const document = parseDocument(text);
	let version = document.get("schemaVersion");

	if (document.errors.length > 0 || typeof version !== "number" || MIGRATIONS[version] === undefined) {
		return text;
	}

	while (MIGRATIONS[version] !== undefined) {
		MIGRATIONS[version](document);
		version += 1;
	}

	document.set("schemaVersion", version);

	return document.toString();
}

export function parseConfig(text: string): ConfigResult {
	const parsed = parseYaml(text, CONFIG);

	return parsed.ok ? { ok: true, config: parsed.data } : parsed;
}

export function checkConfig(config: unknown): ConfigResult {
	const parsed = CONFIG.safeParse(config);

	return parsed.success ? { ok: true, config: parsed.data } : { ok: false, errors: describeIssues(parsed.error, "The config") };
}

// Each value is set on its own, so the comments beside the others stay.
export function withValues(text: string, values: [string[], unknown][]): string {
	const document = parseDocument(text);

	values.forEach(([path, value]) => document.setIn(path, value));

	return document.toString();
}

export function withModel(text: string, model: ModelSetting): string {
	const { price, ...rest } = model;

	return withValues(text, [
		...Object.entries(rest).map(([field, value]): [string[], unknown] => [["model", field], value]),
		...Object.entries(price).map(([field, value]): [string[], unknown] => [["model", "price", field], value]),
	]);
}

export function withLimits(text: string, limits: Partial<Limits>): string {
	return withValues(text, Object.entries(limits).map(([field, value]) => [["limits", field], value]));
}

export interface EnvironmentKeys {
	config: Config;
	providers: Provider[];
}

function environmentKey(env: Record<string, string | undefined>, provider: Provider): string {
	return env[KEY_VARIABLES[provider]]?.trim() ?? "";
}

// A key in the file wins, and the file never gets the environment's key.
export function withEnvironmentKeys(config: Config, env: Record<string, string | undefined>): EnvironmentKeys {
	const fromEnvironment = PROVIDER_NAMES.filter((provider) =>
		(config.providers[provider]?.apiKey ?? "") === "" && environmentKey(env, provider) !== "");
	const filled = Object.fromEntries(fromEnvironment.map((provider) => [provider, { apiKey: environmentKey(env, provider) }]));

	return { config: { ...config, providers: { ...config.providers, ...filled } }, providers: fromEnvironment };
}
