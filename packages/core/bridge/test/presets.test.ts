// Tests for presets.ts, and the preset files it reads.

import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { parsePreset } from "../src/presets.js";

const PRESETS = path.join(import.meta.dirname, "..", "presets");

const MINIMAL = [
	"map:",
	"  MAP_SCRIPT: Pangaea.lua",
	"  MAP_SIZE: MAPSIZE_TINY",
	"  RANDOM_SEED: 1",
	"game:",
	"  RULESET: RULESET_EXPANSION_2",
	"  GAME_HANDICAP: DIFFICULTY_PRINCE",
	"  GAME_SPEED_TYPE: GAMESPEED_ONLINE",
	"  GAME_SYNC_RANDOM_SEED: 2",
	"players:",
	"  agents: 1",
	"  ais: 3",
];

// Returns the errors for a preset the test expects to fail.
function errorsFor(lines: string[]): string[] {
	const result = parsePreset(lines.join("\n"));

	if (result.ok) {
		throw new Error("Expected the preset to fail");
	}

	return result.errors;
}

describe("the preset files", () => {
	test.each(fs.readdirSync(PRESETS))("%s parses", (file) => {
		const result = parsePreset(fs.readFileSync(path.join(PRESETS, file), "utf8"));

		expect(result.ok ? [] : result.errors).toEqual([]);
	});

	test("the smoke test has the seeds in testing.md", () => {
		const result = parsePreset(fs.readFileSync(path.join(PRESETS, "smoke.yaml"), "utf8"));

		expect(result.ok && [result.data.map.RANDOM_SEED, result.data.game.GAME_SYNC_RANDOM_SEED]).toEqual([1796629901, 1796629900]);
	});
});

describe("parsePreset", () => {
	test("leaves out the optional settings", () => {
		const result = parsePreset(MINIMAL.join("\n"));

		expect(result.ok && result.data.game).toEqual({
			RULESET: "RULESET_EXPANSION_2",
			GAME_HANDICAP: "DIFFICULTY_PRINCE",
			GAME_SPEED_TYPE: "GAMESPEED_ONLINE",
			GAME_SYNC_RANDOM_SEED: 2,
		});
	});

	test("rejects a type name with the wrong prefix", () => {
		const lines = MINIMAL.map((line) => line.replace("MAPSIZE_TINY", "TINY"));

		expect(errorsFor(lines)).toEqual(["map.MAP_SIZE: Needs a type name that starts with MAPSIZE_"]);
	});

	test("rejects a map that isn't a script file", () => {
		const lines = MINIMAL.map((line) => line.replace("Pangaea.lua", "Pangaea"));

		expect(errorsFor(lines)).toEqual(["map.MAP_SCRIPT: Needs a map script file, such as Pangaea.lua"]);
	});

	test("rejects a misspelled config ID", () => {
		expect(errorsFor([...MINIMAL, "autosave: 1"])).toEqual(["autosave: Unknown field"]);
	});

	test("rejects a disaster intensity above 4", () => {
		const lines = [...MINIMAL];

		lines.splice(9, 0, "  GAME_REALISM: 5");

		expect(errorsFor(lines)[0]).toMatch(/^game\.GAME_REALISM: /);
	});

	test("rejects text that isn't YAML", () => {
		expect(errorsFor(["map: [", "game"])[0]).toMatch(/^The file isn't valid YAML: /);
	});
});
