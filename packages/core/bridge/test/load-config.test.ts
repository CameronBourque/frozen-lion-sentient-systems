// Tests: docs/design/core/bridge/settings.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { DEFAULT_JOURNAL_ENTRIES, DEFAULT_LIMITS, DEFAULT_MCP_PORT, NO_PRICE } from "../src/config.js";
import { NO_MODEL } from "./no-model.js";
import { type Runtime, saveConnection, saveLimits, saveModel, startConfig } from "../src/load-config.js";

// The file the bridge looks for when --config doesn't name one.
const CONFIG_NAME = "sentient-systems.yaml";

// The example the bridge writes for a missing file, as it loads.
const EXAMPLE = {
	schemaVersion: 2,
	logLevel: "decisions",
	providers: { anthropic: { apiKey: "" }, openai: { apiKey: "" }, google: { apiKey: "" }, xai: { apiKey: "" } },
	model: NO_MODEL,
	keepPlanSignIn: "",
	connection: "",
	mcpPort: DEFAULT_MCP_PORT,
	journalEntries: DEFAULT_JOURNAL_ENTRIES,
	limits: DEFAULT_LIMITS,
};

describe("startConfig", () => {
	let folder: string;

	// Runs startConfig the way tsx runs the bridge, in the test's folder.
	function start(args: string[] = [], env: Record<string, string> = {}): ReturnType<typeof startConfig> {
		return startConfig({ args, cwd: folder, execPath: path.join(folder, "node.exe"), isExecutable: false, env });
	}

	// Writes a config with a key, so a start has no warnings.
	function writeConfig(file: string): void {
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, "schemaVersion: 2\nproviders:\n  anthropic:\n    apiKey: key");
	}

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
	});

	afterEach(() => {
		fs.rmSync(folder, { recursive: true, force: true });
	});

	test("returns the config, its path, and the missing key warning", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 2");

		expect(start()).toEqual({
			ok: true,
			config: { schemaVersion: 2, logLevel: "decisions", providers: {}, model: NO_MODEL, keepPlanSignIn: "", connection: "", mcpPort: DEFAULT_MCP_PORT, journalEntries: DEFAULT_JOURNAL_ENTRIES, limits: DEFAULT_LIMITS },
			path: path.join(folder, CONFIG_NAME),
			settings: expect.anything() as unknown,
			endTurnOnly: false,
			window: false,
			plain: false,
			warnings: [expect.stringContaining("No provider has an API key") as unknown],
			environmentKeys: [],
		});
	});

	test("returns a settings store that holds the config it returns", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 2");

		const started = start();

		expect(started.ok && started.settings.config).toBe(started.ok && started.config);
	});

	test("takes a blank key from the environment, with no warning", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 2");

		expect(start([], { ANTHROPIC_API_KEY: "env-key" })).toMatchObject({
			ok: true,
			config: { providers: { anthropic: { apiKey: "env-key" } } },
			warnings: [],
			environmentKeys: ["anthropic"],
		});
	});

	test("warns when no provider has a key, and names the file", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 2\nproviders:\n  anthropic:\n    apiKey: \"\"");

		expect(start()).toMatchObject({ ok: true, warnings: [expect.stringContaining(path.join(folder, CONFIG_NAME)) as unknown] });
	});

	test("doesn't warn about keys when the saved model is on a plan", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 2\nmodel:\n  mode: subscription");

		expect(start()).toMatchObject({ ok: true, warnings: [] });
	});

	test("has no warnings for a config with one key among blank ones", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 2\nproviders:\n  anthropic:\n    apiKey: \"\"\n  openai:\n    apiKey: key");

		expect(start()).toMatchObject({ ok: true, warnings: [] });
	});

	test("has no warnings for a config with a key", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 2\nproviders:\n  anthropic:\n    apiKey: key");

		expect(start()).toMatchObject({ ok: true, warnings: [] });
	});

	test("loads a new example, says where it wrote it, and warns that no provider has a key", () => {
		const file = path.join(folder, CONFIG_NAME);

		expect(start()).toMatchObject({
			ok: true,
			config: EXAMPLE,
			path: file,
			warnings: [
				`There was no config file, so the bridge wrote one at ${file}. Set up the agent in the bridge, or fill in the file`,
				expect.stringMatching(/^No provider has an API key, so agents can't play yet\. Enter one in the setup, add one in /) as unknown,
			],
		});
	});

	test("runs on the example when it can't write one, and says why", () => {
		// A file where the folder goes makes the write fail.
		fs.writeFileSync(path.join(folder, "blocked"), "");

		const file = path.join(folder, "blocked", CONFIG_NAME);
		const started = start(["--config", file]);

		expect(started).toMatchObject({ ok: true, config: EXAMPLE });
		expect(started.ok && started.warnings[0]).toMatch(/^There was no config file, and the bridge couldn't write one at .*, so it runs on the defaults and saves no setting: /);
		expect(fs.existsSync(file)).toBe(false);
	});

	test("lists each error in a bad file", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 2\nlogLevel: loud\nloglevel: debug");

		expect(start()).toEqual({ ok: false, error: expect.stringMatching(/has errors:\nlogLevel: .*\nloglevel: Unknown field$/) as unknown });
	});

	test("names the options after an unknown one", () => {
		expect(start(["--confg", "x"])).toEqual({ ok: false, error: expect.stringMatching(/--confg.*The options are --config <path>, --window, and --plain$/s) as unknown });
	});

	// turnsPerSession sets the turn count, and the Main menu chooses MCP.
	test.each([[["--turns", "2"], "--turns"], [["--turns=2"], "--turns"], [["--mcp"], "--mcp"]])("refuses %j as an unknown option", (args, option) => {
		expect(start(args)).toEqual({ ok: false, error: expect.stringMatching(new RegExp(`^Unknown option '${option}'.*The options are`, "s")) as unknown });
	});

	test("reads the path in --config, from the current folder, in either form", () => {
		writeConfig(path.join(folder, "tmp", "my.yaml"));

		expect(startConfig({ args: ["--config", "../tmp/my.yaml"], cwd: path.join(folder, "work"), execPath: "", isExecutable: false, env: {} })).toMatchObject({ ok: true, path: path.join(folder, "tmp", "my.yaml") });
		expect(startConfig({ args: ["--config=../tmp/my.yaml"], cwd: path.join(folder, "work"), execPath: "", isExecutable: false, env: {} })).toMatchObject({ ok: true, path: path.join(folder, "tmp", "my.yaml") });
	});

	test("looks next to the executable", () => {
		const runtime: Runtime = { args: [], cwd: path.join(folder, "work"), execPath: path.join(folder, "bin", "sentient-systems-bridge.exe"), isExecutable: true, env: {} };

		writeConfig(path.join(folder, "bin", CONFIG_NAME));

		expect(startConfig(runtime)).toMatchObject({ ok: true, path: path.join(folder, "bin", CONFIG_NAME) });
	});

	test("reads --window", () => {
		writeConfig(path.join(folder, CONFIG_NAME));

		expect(start()).toMatchObject({ ok: true, window: false });
		expect(start(["--window"])).toMatchObject({ ok: true, window: true });
	});

	test("reads --plain", () => {
		writeConfig(path.join(folder, CONFIG_NAME));

		expect(start()).toMatchObject({ ok: true, plain: false });
		expect(start(["--plain"])).toMatchObject({ ok: true, plain: true });
	});

	test("fails on --config with no path, and names the options", () => {
		expect(start(["--config"])).toEqual({ ok: false, error: expect.stringMatching(/--config.*The options are/s) as unknown });
	});

	test("writes the example for a missing file, in a new folder, and the example loads", () => {
		const file = path.join(folder, "tmp", CONFIG_NAME);

		expect(start(["--config", file])).toMatchObject({ ok: true, config: EXAMPLE });
		expect(start(["--config", file])).toMatchObject({ ok: true, config: EXAMPLE, warnings: [expect.stringContaining("No provider has an API key") as unknown] });
	});

	test("passes --end-turn-only on, and skips the missing key warning", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 2");

		expect(start(["--end-turn-only"])).toMatchObject({ ok: true, endTurnOnly: true, warnings: [] });
	});

	test("loads a version 1 file with its run limits as session limits, and writes it back with its comments", () => {
		const file = path.join(folder, CONFIG_NAME);

		fs.writeFileSync(file, "schemaVersion: 1\nproviders:\n  anthropic:\n    apiKey: key\nlimits:\n  # Stops the bridge.\n  tokensPerRun: 5000\n  costPerRun: 2\n");

		expect(start()).toMatchObject({ ok: true, config: { schemaVersion: 2, limits: { tokensPerSession: 5000, costPerSession: 2 } }, warnings: [] });
		expect(fs.readFileSync(file, "utf8")).toBe("schemaVersion: 2\nproviders:\n  anthropic:\n    apiKey: key\nlimits:\n  # Stops the bridge.\n  tokensPerSession: 5000\n  costPerSession: 2\n");
	});

	test("still loads a version 1 file it can't write back, and says why", () => {
		const file = path.join(folder, CONFIG_NAME);

		fs.writeFileSync(file, "schemaVersion: 1\nproviders:\n  anthropic:\n    apiKey: key\nlimits:\n  tokensPerRun: 5000\n");
		// A folder where the temporary file goes makes the write fail.
		fs.mkdirSync(`${file}.tmp`);

		expect(start()).toMatchObject({ ok: true, config: { limits: { tokensPerSession: 5000 } }, warnings: [expect.stringMatching(/^Couldn't update .* to schema version 2, so the bridge updates it again at each start: /) as unknown] });
		expect(fs.readFileSync(file, "utf8")).toContain("tokensPerRun: 5000");
	});
});

describe("saveModel", () => {
	const MODEL = { mode: "api-key", provider: "google", id: "gemini-pro", effort: "medium", price: NO_PRICE } as const;
	let folder: string;

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
	});

	afterEach(() => {
		fs.rmSync(folder, { recursive: true, force: true });
	});

	test("saves the model into the example, which still loads", () => {
		const runtime: Runtime = { args: [], cwd: folder, execPath: "", isExecutable: false, env: {} };
		const file = path.join(folder, CONFIG_NAME);

		// The first start writes the example.
		startConfig(runtime);

		expect(saveModel(file, MODEL)).toBeUndefined();
		expect(startConfig(runtime)).toMatchObject({ ok: true, config: { model: MODEL } });
		expect(fs.readFileSync(file, "utf8")).toContain("# The model the agents use");
	});

	test("says why it couldn't save", () => {
		const file = path.join(folder, "missing", CONFIG_NAME);

		expect(saveModel(file, MODEL)).toMatch(/^Couldn't save the model to .*, so the bridge will ask again next time: /);
	});
});

describe("saveLimits", () => {
	let folder: string;

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
	});

	afterEach(() => {
		fs.rmSync(folder, { recursive: true, force: true });
	});

	test("saves the limits into the example, which the next start reads with its comments", () => {
		const runtime: Runtime = { args: [], cwd: folder, execPath: "", isExecutable: false, env: {} };
		const file = path.join(folder, CONFIG_NAME);

		// The first start writes the example.
		startConfig(runtime);

		expect(saveLimits(file, { turnsPerSession: 12, costPerSession: 3 })).toBeUndefined();
		expect(startConfig(runtime)).toMatchObject({ ok: true, config: { limits: { turnsPerSession: 12, costPerSession: 3 } } });
		expect(fs.readFileSync(file, "utf8")).toContain("# A session runs from the bridge's start to its exit.");
	});

	test("says why it couldn't save", () => {
		const file = path.join(folder, "missing", CONFIG_NAME);

		expect(saveLimits(file, { turnsPerSession: 1 })).toMatch(/^Couldn't save the limits to .*, so they hold for this session only: /);
	});
});

describe("saveConnection", () => {
	let folder: string;

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
	});

	afterEach(() => {
		fs.rmSync(folder, { recursive: true, force: true });
	});

	test("saves the connection into the example, which the next start reads with its comments", () => {
		const runtime: Runtime = { args: [], cwd: folder, execPath: "", isExecutable: false, env: {} };
		const file = path.join(folder, CONFIG_NAME);

		startConfig(runtime);

		expect(saveConnection(file, "mcp")).toBeUndefined();
		expect(startConfig(runtime)).toMatchObject({ ok: true, config: { connection: "mcp" } });
		expect(fs.readFileSync(file, "utf8")).toContain("# Who plays the turns:");
	});

	test("says why it couldn't save", () => {
		const file = path.join(folder, "missing", CONFIG_NAME);

		expect(saveConnection(file, "agent")).toMatch(/^Couldn't save the connection to .*, so the next start opens on the one saved before: /);
	});
});
