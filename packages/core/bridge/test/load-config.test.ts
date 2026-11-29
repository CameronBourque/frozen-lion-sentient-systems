// Tests for load-config.ts.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { DEFAULT_JOURNAL_ENTRIES, DEFAULT_LIMITS, DEFAULT_MCP_PORT, NO_MODEL, NO_PRICE, parseConfig } from "../src/config.js";
import { CONFIG_NAME, EXAMPLE_CONFIG, findConfigPath, keyWarning, loadConfig, saveModel, startConfig } from "../src/load-config.js";

const EXECUTABLE = path.resolve("/games/bridge/sentient-systems-bridge.exe");
const CWD = path.resolve("/work/bridge");

describe("findConfigPath", () => {
	test("reads the path in --config, from the current folder", () => {
		const found = findConfigPath({ args: ["--config", "../tmp/my.yaml"], cwd: CWD, execPath: EXECUTABLE, isExecutable: true, env: {} });

		expect(found).toEqual({ ok: true, path: path.resolve("/work/tmp/my.yaml"), mcp: false, endTurnOnly: false });
	});

	test("reads --config in its = form", () => {
		const found = findConfigPath({ args: ["--config=my.yaml"], cwd: CWD, execPath: EXECUTABLE, isExecutable: false, env: {} });

		expect(found).toEqual({ ok: true, path: path.join(CWD, "my.yaml"), mcp: false, endTurnOnly: false });
	});

	test("looks next to the executable", () => {
		const found = findConfigPath({ args: [], cwd: CWD, execPath: EXECUTABLE, isExecutable: true, env: {} });

		expect(found).toEqual({ ok: true, path: path.join(path.dirname(EXECUTABLE), CONFIG_NAME), mcp: false, endTurnOnly: false });
	});

	test("looks in the current folder when tsx runs the bridge", () => {
		const found = findConfigPath({ args: [], cwd: CWD, execPath: EXECUTABLE, isExecutable: false, env: {} });

		expect(found).toEqual({ ok: true, path: path.join(CWD, CONFIG_NAME), mcp: false, endTurnOnly: false });
	});

	test("reads --mcp, with or without --config", () => {
		expect(findConfigPath({ args: ["--mcp"], cwd: CWD, execPath: EXECUTABLE, isExecutable: false, env: {} })).toEqual({ ok: true, path: path.join(CWD, CONFIG_NAME), mcp: true, endTurnOnly: false });
		expect(findConfigPath({ args: ["--config", "my.yaml", "--mcp"], cwd: CWD, execPath: EXECUTABLE, isExecutable: false, env: {} })).toEqual({ ok: true, path: path.join(CWD, "my.yaml"), mcp: true, endTurnOnly: false });
	});

	test("reads --turns as a whole number", () => {
		expect(findConfigPath({ args: ["--turns", "2"], cwd: CWD, execPath: EXECUTABLE, isExecutable: false, env: {} })).toEqual({ ok: true, path: path.join(CWD, CONFIG_NAME), mcp: false, endTurnOnly: false, turns: 2 });
	});

	test.each(["0", "-1", "1.5", "two", ""])("fails on --turns %j", (turns) => {
		expect(findConfigPath({ args: [`--turns=${turns}`], cwd: CWD, execPath: EXECUTABLE, isExecutable: false, env: {} })).toEqual({ ok: false, error: `--turns needs a whole number above 0, and got "${turns}"` });
	});

	test("fails on an unknown option", () => {
		const found = findConfigPath({ args: ["--confg", "my.yaml"], cwd: CWD, execPath: EXECUTABLE, isExecutable: true, env: {} });

		expect(found).toMatchObject({ ok: false, error: expect.stringContaining("--confg") as unknown });
	});

	test("fails on --config with no path", () => {
		const found = findConfigPath({ args: ["--config"], cwd: CWD, execPath: EXECUTABLE, isExecutable: true, env: {} });

		expect(found).toMatchObject({ ok: false, error: expect.stringContaining("--config") as unknown });
	});
});

describe("loadConfig", () => {
	let folder: string;

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
	});

	afterEach(() => {
		fs.rmSync(folder, { recursive: true, force: true });
	});

	test("reads a valid file", () => {
		const file = path.join(folder, CONFIG_NAME);

		fs.writeFileSync(file, "schemaVersion: 1\nlogLevel: debug");

		expect(loadConfig(file)).toEqual({ result: "loaded", config: { schemaVersion: 1, logLevel: "debug", providers: {}, model: NO_MODEL, mcpPort: DEFAULT_MCP_PORT, journalEntries: DEFAULT_JOURNAL_ENTRIES, limits: DEFAULT_LIMITS } });
	});

	test("returns the errors of a bad file", () => {
		const file = path.join(folder, CONFIG_NAME);

		fs.writeFileSync(file, "schemaVersion: 1\nlogLevel: loud");

		expect(loadConfig(file)).toMatchObject({ result: "invalid", errors: [expect.stringMatching(/^logLevel: /) as unknown] });
	});

	test("writes the example for a missing file, in a new folder", () => {
		const file = path.join(folder, "tmp", CONFIG_NAME);

		expect(loadConfig(file)).toEqual({ result: "created" });
		expect(fs.readFileSync(file, "utf8")).toBe(EXAMPLE_CONFIG);
	});
});

describe("EXAMPLE_CONFIG", () => {
	test("is a valid config with every provider and no keys", () => {
		expect(parseConfig(EXAMPLE_CONFIG)).toEqual({
			ok: true,
			config: { schemaVersion: 1, logLevel: "decisions", providers: { anthropic: { apiKey: "" }, openai: { apiKey: "" }, google: { apiKey: "" }, xai: { apiKey: "" } }, model: NO_MODEL, mcpPort: DEFAULT_MCP_PORT, journalEntries: DEFAULT_JOURNAL_ENTRIES, limits: DEFAULT_LIMITS },
		});
	});
});

describe("keyWarning", () => {
	test("warns when no provider has a key, and names the file", () => {
		const config = { schemaVersion: 1 as const, logLevel: "decisions" as const, providers: { anthropic: { apiKey: "" } }, model: NO_MODEL, mcpPort: DEFAULT_MCP_PORT, journalEntries: DEFAULT_JOURNAL_ENTRIES, limits: DEFAULT_LIMITS };

		expect(keyWarning(config, "C:/bridge/sentient-systems.yaml")).toContain("C:/bridge/sentient-systems.yaml");
	});

	test("warns when there are no providers", () => {
		expect(keyWarning({ schemaVersion: 1, logLevel: "decisions", providers: {}, model: NO_MODEL, mcpPort: DEFAULT_MCP_PORT, journalEntries: DEFAULT_JOURNAL_ENTRIES, limits: DEFAULT_LIMITS }, "x.yaml")).toBeDefined();
	});

	test("lets a config with one key through", () => {
		const config = { schemaVersion: 1 as const, logLevel: "decisions" as const, providers: { anthropic: { apiKey: "" }, openai: { apiKey: "key" } }, model: NO_MODEL, mcpPort: DEFAULT_MCP_PORT, journalEntries: DEFAULT_JOURNAL_ENTRIES, limits: DEFAULT_LIMITS };

		expect(keyWarning(config, "x.yaml")).toBeUndefined();
	});
});

describe("startConfig", () => {
	let folder: string;

	// Runs startConfig the way tsx runs the bridge, in the test's folder.
	function start(args: string[] = [], env: Record<string, string> = {}): ReturnType<typeof startConfig> {
		return startConfig({ args, cwd: folder, execPath: EXECUTABLE, isExecutable: false, env });
	}

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
	});

	afterEach(() => {
		fs.rmSync(folder, { recursive: true, force: true });
	});

	test("returns the config, its path, and the missing key warning", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 1");

		expect(start()).toEqual({
			ok: true,
			config: { schemaVersion: 1, logLevel: "decisions", providers: {}, model: NO_MODEL, mcpPort: DEFAULT_MCP_PORT, journalEntries: DEFAULT_JOURNAL_ENTRIES, limits: DEFAULT_LIMITS },
			path: path.join(folder, CONFIG_NAME),
			mcp: false,
			endTurnOnly: false,
			warnings: [expect.stringContaining("No provider has an API key") as unknown],
			environmentKeys: [],
		});
	});

	test("takes a blank key from the environment, with no warning", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 1");

		expect(start([], { ANTHROPIC_API_KEY: "env-key" })).toMatchObject({
			ok: true,
			config: { providers: { anthropic: { apiKey: "env-key" } } },
			warnings: [],
			environmentKeys: ["anthropic"],
		});
	});

	test("has no warnings for a config with a key", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 1\nproviders:\n  anthropic:\n    apiKey: key");

		expect(start()).toMatchObject({ ok: true, warnings: [] });
	});

	test("says how to fill in a new example, and names its path", () => {
		expect(start()).toEqual({ ok: false, error: expect.stringContaining(path.join(folder, CONFIG_NAME)) as unknown });
	});

	test("lists each error in a bad file", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 1\nlogLevel: loud\nloglevel: debug");

		expect(start()).toEqual({ ok: false, error: expect.stringMatching(/has errors:\nlogLevel: .*\nloglevel: Unknown field$/) as unknown });
	});

	test("names the options after an unknown one", () => {
		expect(start(["--confg", "x"])).toEqual({ ok: false, error: expect.stringContaining("The options are --config <path>, --mcp, --end-turn-only, and --turns <n>") as unknown });
	});

	test("passes --end-turn-only on, skips the missing key warning, and warns that --mcp makes it do nothing", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 1");

		expect(start(["--end-turn-only"])).toMatchObject({ ok: true, endTurnOnly: true, warnings: [] });
		expect(start(["--end-turn-only", "--mcp"])).toMatchObject({ ok: true, endTurnOnly: true, warnings: ["--end-turn-only does nothing with --mcp, because the bridge plays no agent turns"] });
	});

	test("passes --turns on, and warns that --mcp makes it do nothing", () => {
		fs.writeFileSync(path.join(folder, CONFIG_NAME), "schemaVersion: 1\nproviders:\n  anthropic:\n    apiKey: key");

		expect(start(["--turns", "2"])).toMatchObject({ ok: true, turns: 2, warnings: [] });
		expect(start(["--turns", "2", "--mcp"])).toMatchObject({ ok: true, turns: 2, warnings: ["--turns does nothing with --mcp, because the bridge plays no agent turns"] });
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
		const file = path.join(folder, CONFIG_NAME);

		fs.writeFileSync(file, EXAMPLE_CONFIG);

		expect(saveModel(file, MODEL)).toBeUndefined();
		expect(loadConfig(file)).toMatchObject({ result: "loaded", config: { model: MODEL } });
		expect(fs.readFileSync(file, "utf8")).toContain("# The model the agents use");
	});

	test("says why it couldn't save", () => {
		const file = path.join(folder, "missing", CONFIG_NAME);

		expect(saveModel(file, MODEL)).toMatch(/^Couldn't save the model to .*, so the bridge will ask again next time: /);
	});
});
