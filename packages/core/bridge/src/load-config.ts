// Finds and reads the config file, next to the executable or at --config. A
// missing file gets a commented template.
// docs/design/core/bridge/settings.md has the design.

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { type Config, DEFAULT_JOURNAL_ENTRIES, DEFAULT_LIMITS, DEFAULT_MCP_PORT, EFFORTS, KEY_VARIABLES, type Limits, type ModelSetting, PROVIDER_NAMES, type Provider, SCHEMA_VERSION, migrateConfig, parseConfig, withEnvironmentKeys, withLimits, withModel, withValues } from "./config.js";
import { replaceFile } from "./files/replace-file.js";
import { DEFAULT_LOG_LEVEL } from "./log.js";
import { LOG_LEVELS } from "./log-levels.js";
import { RUN_MODE_NAMES } from "./model/providers/provider.js";
import { UNSET } from "./unset.js";

const CONFIG_NAME = "sentient-systems.yaml";

// What the bridge writes when the file is missing. It must pass parseConfig,
// and a test checks it.
const EXAMPLE_CONFIG = `# Settings for the Sentient Systems bridge. Agent slots, personalities, and sweat levels are
# chosen in the game's setup screen and saved with the game, so they aren't here.

# The version of this file's format. Leave it as it is. The bridge updates older files when it
# loads them.
schemaVersion: ${SCHEMA_VERSION}

# How much the bridge writes to its log, from quietest to noisiest: ${LOG_LEVELS.join(", ")}. Each
# level also writes every quieter level. "debug" also writes each prompt and response, so its logs
# can be large.
logLevel: ${DEFAULT_LOG_LEVEL}

# An API key for each provider whose models the agents use. Fill in at least one. Delete a provider
# you don't use. A blank key comes from its environment variable instead, if it is set:
# ${PROVIDER_NAMES.map((provider) => KEY_VARIABLES[provider]).join(", ")}.
providers:
${PROVIDER_NAMES.map((provider) => `  ${provider}:\n    apiKey: ""`).join("\n")}

# The model the agents use, and how hard it thinks before it answers. The bridge asks for these
# when it starts, and saves your choice here. The run mode is how the model is paid for, one of:
# ${RUN_MODE_NAMES.join(", ")}. The provider is one of: ${PROVIDER_NAMES.join(", ")}. The effort is
# one of: ${EFFORTS.join(", ")}.
model:
  mode: api-key
  provider: ""
  id: ""
  effort: ""
  # The model's price in US dollars per million tokens. The picker fills it from a public price
  # list, and you can change it. With a price, the log shows each call's cost. Picking another
  # model replaces it. ${UNSET} is no price, and a cache price of ${UNSET} uses the input price. Write
  # each price as a plain number, with no quotes.
  price:
    input: ${UNSET}
    output: ${UNSET}
    cacheRead: ${UNSET}
    cacheWrite: ${UNSET}

# Whether the bridge keeps a plan's sign-in on this computer, such as a ChatGPT plan, so you don't
# sign in again on each start. With false, you sign in on each start. The bridge asks the first
# time you sign in, and saves your answer here. "" is not asked yet.
keepPlanSignIn: ""

# The port where the bridge serves its MCP tools while you choose MCP, for Claude Code and the
# MCP Inspector. Change it if another program uses it.
mcpPort: ${DEFAULT_MCP_PORT}

# How many of an agent's newest journal entries each turn's prompt holds. More entries give the
# agent more of its past, and cost more tokens on every turn.
journalEntries: ${DEFAULT_JOURNAL_ENTRIES}

# Limits on each agent turn, so one stuck turn can't stop a game. When the agent reaches one, the
# bridge logs a warning and ends its turn. retriesPerAction is how many actions in a row may fail,
# where a reply with no tool call counts as a failure. actionsPerTurn counts the tools that act in
# the game, not the ones that read it. turnMinutes is how long a turn may take.
#
# The spending limits cap the model calls, so an agent never spends more than you allow. Tokens
# count input and output. Cost is in US dollars, and needs the model's price. A turn that reaches
# its limit ends as it does at the limits above.
#
# A session runs from the bridge's start to its exit. turnsPerSession, tokensPerSession, and
# costPerSession count across every run in it. At one of them, the run stops, and the game waits on
# the agent's turn until you raise the limit or start the bridge again.
#
# ${UNSET} is no limit. Write each limit as a plain number, with no quotes.
limits:
  retriesPerAction: ${DEFAULT_LIMITS.retriesPerAction}
  actionsPerTurn: ${DEFAULT_LIMITS.actionsPerTurn}
  turnMinutes: ${DEFAULT_LIMITS.turnMinutes}
  turnsPerSession: ${UNSET}
  tokensPerTurn: ${UNSET}
  tokensPerSession: ${UNSET}
  costPerTurn: ${UNSET}
  costPerSession: ${UNSET}
`;

// Where the bridge runs from. In development, tsx runs the bridge with
// node.exe, so the folder of the executable would be Node's install folder.
export interface Runtime {
	args: string[];
	cwd: string;
	execPath: string;
	isExecutable: boolean;
	env: Record<string, string | undefined>;
}

type FindResult =
	| { ok: true; path: string; mcp: boolean; endTurnOnly: boolean; window: boolean; savedSetup: boolean }
	| { ok: false; error: string };

// Returns the config file's path from --config, or the default for how the
// bridge runs: next to the executable, or in the current folder when tsx runs
// it. Also says whether --mcp, --end-turn-only, --window, and --saved-setup
// are set.
function findConfigPath(runtime: Runtime): FindResult {
	let config: string | undefined;
	let mcp: boolean | undefined;
	let endTurnOnly: boolean | undefined;
	let window: boolean | undefined;
	let savedSetup: boolean | undefined;

	try {
		({ values: { config, mcp, "end-turn-only": endTurnOnly, window, "saved-setup": savedSetup } } = parseArgs({
			args: runtime.args,
			options: { config: { type: "string" }, mcp: { type: "boolean" }, "end-turn-only": { type: "boolean" }, window: { type: "boolean" }, "saved-setup": { type: "boolean" } },
		}));
	} catch (error) {
		// parseArgs throws for an unknown or incomplete option, such as a
		// misspelled "--confg".
		return { ok: false, error: (error as Error).message };
	}

	const folder = runtime.isExecutable ? path.dirname(runtime.execPath) : runtime.cwd;
	const file = config === undefined ? path.join(folder, CONFIG_NAME) : path.resolve(runtime.cwd, config);

	return { ok: true, path: file, mcp: mcp ?? false, endTurnOnly: endTurnOnly ?? false, window: window ?? false, savedSetup: savedSetup ?? false };
}

// warning says why a migrated file couldn't be written back.
type LoadResult =
	| { result: "loaded"; config: Config; warning: string | undefined }
	| { result: "created" }
	| { result: "invalid"; errors: string[] };

// Writes a file migrated to SCHEMA_VERSION back, so a later save writes its
// new keys. A file that can't be written still loads, migrated again at each
// start.
function writeMigrated(file: string, text: string): string | undefined {
	try {
		replaceFile(file, text);

		return undefined;
	} catch (error) {
		return `Couldn't update ${file} to schema version ${SCHEMA_VERSION}, so the bridge updates it again at each start: ${(error as Error).message}`;
	}
}

// Reads the config file at a path, migrated to SCHEMA_VERSION. A missing file
// gets the example, in a new folder if needed.
function loadConfig(file: string): LoadResult {
	if (!fs.existsSync(file)) {
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, EXAMPLE_CONFIG);

		return { result: "created" };
	}

	const text = fs.readFileSync(file, "utf8");
	const migrated = migrateConfig(text);
	const parsed = parseConfig(migrated);

	if (!parsed.ok) {
		return { result: "invalid", errors: parsed.errors };
	}

	return { result: "loaded", config: parsed.config, warning: migrated === text ? undefined : writeMigrated(file, migrated) };
}

// Rewrites the config file with an edit of its text, or returns why it
// couldn't, such as a file that is read-only.
function editConfig(file: string, edit: (text: string) => string): string | undefined {
	try {
		replaceFile(file, edit(fs.readFileSync(file, "utf8")));

		return undefined;
	} catch (error) {
		return (error as Error).message;
	}
}

export function saveModel(file: string, model: ModelSetting): string | undefined {
	const error = editConfig(file, (text) => withModel(text, model));

	return error === undefined ? undefined : `Couldn't save the model to ${file}, so the bridge will ask again next time: ${error}`;
}

export function saveLimits(file: string, limits: Partial<Limits>): string | undefined {
	const error = editConfig(file, (text) => withLimits(text, limits));

	return error === undefined ? undefined : `Couldn't save the limits to ${file}, so they hold for this session only: ${error}`;
}

// The error never holds the key, since it comes from reading or writing the
// file.
export function saveApiKey(file: string, provider: Provider, key: string): string | undefined {
	const error = editConfig(file, (text) => withValues(text, [[["providers", provider, "apiKey"], key]]));

	return error === undefined ? undefined : `Couldn't save the API key for ${provider} to ${file}, so it holds for this session only: ${error}`;
}

export function saveKeepPlanSignIn(file: string, keep: boolean): string | undefined {
	const error = editConfig(file, (text) => withValues(text, [[["keepPlanSignIn"], keep]]));

	return error === undefined ? undefined : `Couldn't save whether to keep the plan's sign-in to ${file}, so the bridge will ask again next time: ${error}`;
}

// A warning when the saved run mode is API key and no provider has a key. A
// plan's run mode plays with no key.
function keyWarning(config: Config, file: string): string | undefined {
	const hasKey = Object.values(config.providers).some((provider) => provider.apiKey !== "");

	return hasKey || config.model.mode !== "api-key" ? undefined :`No provider has an API key, so agents can't play yet. Add one in ${file}, or set ${Object.values(KEY_VARIABLES).join(", ")}`;
}

// What the bridge does with its config when it starts: run with the config and
// print the warnings, or print the error and exit.
export type StartResult =
	| { ok: true; config: Config; path: string; mcp: boolean; endTurnOnly: boolean; window: boolean; savedSetup: boolean; warnings: string[]; environmentKeys: Provider[] }
	| { ok: false; error: string };

// --end-turn-only is for dev checks, so the help text leaves it out.
const OPTIONS = "The options are --config <path>, --mcp, and --window";

// Finds and loads the config file, and says what the user should do about each
// problem.
export function startConfig(runtime: Runtime): StartResult {
	const found = findConfigPath(runtime);

	if (!found.ok) {
		return { ok: false, error: `${found.error}. ${OPTIONS}` };
	}

	const loaded = loadConfig(found.path);

	if (loaded.result === "created") {
		return { ok: false, error: `There was no config file, so the bridge wrote an example at ${found.path}. Fill it in, then start the bridge again` };
	}

	if (loaded.result === "invalid") {
		return { ok: false, error: `The config file ${found.path} has errors:\n${loaded.errors.join("\n")}` };
	}

	const { config, providers } = withEnvironmentKeys(loaded.config, runtime.env);
	const warnings = [
		loaded.warning,
		found.endTurnOnly ? undefined : keyWarning(config, found.path),
		endTurnOnlyWarning(found.mcp, found.endTurnOnly),
		savedSetupWarning(found),
	].filter((warning) => warning !== undefined);

	return { ok: true, config, path: found.path, mcp: found.mcp, endTurnOnly: found.endTurnOnly, window: found.window, savedSetup: found.savedSetup, warnings, environmentKeys: providers };
}

// --saved-setup stands in for the bridge window's setup form, so a console,
// whose picker asks, and --end-turn-only, which plays no model, ignore it.
function savedSetupWarning({ savedSetup, window, endTurnOnly }: Pick<Extract<FindResult, { ok: true }>, "savedSetup" | "window" | "endTurnOnly">): string | undefined {
	if (!savedSetup) {
		return undefined;
	}

	if (!window) {
		return "--saved-setup does nothing without --window, because the console's picker asks for the setup";
	}

	return endTurnOnly ? "--saved-setup does nothing with --end-turn-only, because no model plays" : undefined;
}

// With --mcp, the MCP client plays the turns, so the bridge ends none.
function endTurnOnlyWarning(mcp: boolean, endTurnOnly: boolean): string | undefined {
	return mcp && endTurnOnly ? "--end-turn-only does nothing with --mcp, because the bridge plays no agent turns" : undefined;
}
