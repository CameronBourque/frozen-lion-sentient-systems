// Tests: docs/design/core/bridge/settings.md#settings-store

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DEFAULT_LIMITS } from "../src/config.js";
import { startConfig } from "../src/load-config.js";
import type { Settings } from "../src/settings.js";

let folder: string;
let file: string;

function start(env: Record<string, string> = {}, warn: (text: string) => void = () => undefined): ReturnType<typeof startConfig> {
	return startConfig({ args: ["--config", file], cwd: folder, execPath: "", isExecutable: false, env }, warn);
}

// Starts on the example the bridge writes for a missing file.
function settingsOf(env: Record<string, string> = {}, warn?: (text: string) => void): Settings {
	const started = start(env, warn);

	if (!started.ok) {
		throw new Error(started.error);
	}

	return started.settings;
}

beforeEach(() => {
	folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
	file = path.join(folder, "sentient-systems.yaml");
});

afterEach(() => {
	fs.rmSync(folder, { recursive: true, force: true });
});

test("set changes the config in place and leaves the file as it is", () => {
	const settings = settingsOf();
	const { config } = settings;
	const before = fs.readFileSync(file, "utf8");

	expect(settings.set("limits", { turnsPerSession: 12 })).toEqual({ ok: true });
	expect(config.limits).toEqual({ ...DEFAULT_LIMITS, turnsPerSession: 12 });
	expect(fs.readFileSync(file, "utf8")).toBe(before);
});

test("set replaces a setting that isn't an object", () => {
	const settings = settingsOf();

	expect(settings.set("connection", "mcp")).toEqual({ ok: true });
	expect(settings.config.connection).toBe("mcp");
});

test("set refuses a bad value, names its field, and keeps the old value", () => {
	const settings = settingsOf();

	expect(settings.set("limits", { turnsPerSession: 0 })).toEqual({ ok: false, errors: [expect.stringMatching(/^limits\.turnsPerSession: Write -1 for no limit/) as unknown] });
	expect(settings.config.limits).toEqual(DEFAULT_LIMITS);
});

test("save writes only the fields it is given, and the file keeps its comments", () => {
	const settings = settingsOf();

	expect(settings.save("limits", { turnsPerSession: 12, costPerTurn: undefined })).toEqual({ ok: true });
	expect(settings.config.limits.turnsPerSession).toBe(12);
	expect(fs.readFileSync(file, "utf8")).toContain("# Limits on each agent turn");
	expect(start()).toMatchObject({ ok: true, settings: { config: { limits: { ...DEFAULT_LIMITS, turnsPerSession: 12 } } } });
});

test("save writes the checked value, as the next start reads it", () => {
	const settings = settingsOf();

	expect(settings.save("model", { price: { input: "" as unknown as number } })).toEqual({ ok: true });
	expect(fs.readFileSync(file, "utf8")).toMatch(/input: -1\n/);
});

test("save writes a whole model in place, keeping each comment, and an older blank price as -1", () => {
	fs.writeFileSync(file, [
		"schemaVersion: 2",
		"# The model.",
		"model:",
		"  # Picked by the bridge.",
		"  mode: api-key",
		"  provider: \"\"",
		"  id: \"\"",
		"  effort: \"\"",
		"  # Per million tokens.",
		"  price:",
		"    # Input first.",
		"    input: \"\"",
		"    output: \"\"",
		"    cacheRead: \"\"",
		"    cacheWrite: \"\"",
		"",
	].join("\n"));

	const settings = settingsOf();

	expect(settings.save("model", { mode: "api-key", provider: "openai", id: "some-model", effort: "high", price: { input: 2.5, output: 10, cacheRead: 0.25, cacheWrite: -1 } })).toEqual({ ok: true });
	expect(fs.readFileSync(file, "utf8")).toBe([
		"schemaVersion: 2",
		"# The model.",
		"model:",
		"  # Picked by the bridge.",
		"  mode: api-key",
		"  provider: \"openai\"",
		"  id: \"some-model\"",
		"  effort: \"high\"",
		"  # Per million tokens.",
		"  price:",
		"    # Input first.",
		"    input: 2.5",
		"    output: 10",
		"    cacheRead: 0.25",
		"    cacheWrite: -1",
		"",
	].join("\n"));
});

test("save adds a setting the file doesn't have", () => {
	fs.writeFileSync(file, "schemaVersion: 2\n");

	const settings = settingsOf();

	expect(settings.save("model", { provider: "openai", id: "some-model" })).toEqual({ ok: true });
	expect(start()).toMatchObject({ ok: true, settings: { config: { model: { provider: "openai", id: "some-model", price: { input: -1 } } } } });
});

test("save never writes a key from the environment", () => {
	const settings = settingsOf({ ANTHROPIC_API_KEY: "env-key" });

	expect(settings.save("providers", { openai: { apiKey: "typed-key" } })).toEqual({ ok: true });
	expect(settings.config.providers).toMatchObject({ anthropic: { apiKey: "env-key" }, openai: { apiKey: "typed-key" } });
	expect(start()).toMatchObject({ ok: true, settings: { config: { providers: { anthropic: { apiKey: "" }, openai: { apiKey: "typed-key" } } } } });
});

test("save refuses a bad value and writes nothing", () => {
	const settings = settingsOf();
	const before = fs.readFileSync(file, "utf8");

	expect(settings.save("mcpPort", 0)).toEqual({ ok: false, errors: [expect.stringMatching(/^mcpPort: /) as unknown] });
	expect(fs.readFileSync(file, "utf8")).toBe(before);
});

test("save that can't write warns and keeps the value for the session", () => {
	const warn = vi.fn();
	const settings = settingsOf({}, warn);

	fs.rmSync(file);

	expect(settings.save("keepPlanSignIn", true)).toEqual({ ok: true });
	expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^Couldn't save keepPlanSignIn to .*, so it holds for this session only: /));
	expect(settings.config.keepPlanSignIn).toBe(true);
});
