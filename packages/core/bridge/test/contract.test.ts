// Contract tests: docs/rules/testing.md

import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { z } from "zod";
import { ACTION_RESULT, type ActionSpec } from "../src/actions/actions.js";
import { CHANGED } from "../src/actions/changes.js";
import { ACTION_SPECS } from "../src/actions/specs.js";
import { unitAction } from "../src/actions/units.js";
import { CHOICES } from "../src/choices/choices.js";
import { CLOSED_SESSIONS } from "../src/agents/unanswered.js";
import { GAME } from "../src/game/game.js";
import { PAGE_REPLY, SEARCH, SECTION_REPLY, SECTIONS } from "../src/lookup/lookup.js";
import { CHECKPOINTS } from "../src/memory/checkpoints.js";
import { METRICS } from "../src/metrics/metrics.js";
import { REPLAY } from "../src/metrics/replay.js";
import { PLACEMENT } from "../src/placement/placement.js";
import { CITY_ROUTES } from "../src/state/city-routes.js";
import { GREAT_WORK_MOVES } from "../src/state/great-work-moves.js";
import { STATE } from "../src/state/state.js";
import { GOVERNOR_TREE } from "../src/trees/governors.js";
import { TREE } from "../src/trees/research.js";

const FIXTURES = path.join(import.meta.dirname, "lua-fixtures");
const SCRIPTS = path.join(import.meta.dirname, "../../mod/Scripts");
const PREFIX = "SentientSystems_";

// A value of each field's type, so a spec's args can run.
const SAMPLES: Partial<Record<string, unknown>> = { array: [], string: "", number: 0, boolean: false };

function sample(schema: z.ZodType): unknown {
	if (schema instanceof z.ZodObject) {
		return Object.fromEntries(Object.entries<z.ZodType>(schema.shape).map(([name, field]) => [name, sample(field)]));
	}

	return schema instanceof z.ZodEnum ? schema.options[0] : SAMPLES[schema.def.type];
}

interface SpecCall {
	lua: string;
	parameters?: number;
	result: z.ZodType;
}

// The player ID comes first, before the spec's args.
function callsOf(spec: ActionSpec): SpecCall[] {
	const input = sample(spec.input) as Record<string, unknown>;

	if ("rows" in spec) {
		return Object.entries(spec.rows).map(([name, row]) => ({ lua: row.lua, parameters: 1 + row.args(input, name).length, result: ACTION_RESULT }));
	}

	if ("run" in spec) {
		return spec.calls.map((lua) => ({ lua, result: ACTION_RESULT }));
	}

	return [{ lua: spec.lua, parameters: 1 + (spec.args?.(input) ?? []).length, result: spec.result ?? ACTION_RESULT }];
}

const SPEC_CALLS = ACTION_SPECS.flatMap(callsOf);

const READS: Record<string, z.ZodType> = {
	GetGame: GAME,
	GetCheckpoints: CHECKPOINTS,
	GetState: STATE,
	GetChoices: CHOICES,
	GetTechTree: TREE,
	GetCivicTree: TREE,
	GetGovernorTree: GOVERNOR_TREE,
	GetPlacement: PLACEMENT,
	GetMetrics: METRICS,
	GetReplayData: REPLAY,
	GetChanged: CHANGED,
	GetCityRoutes: CITY_ROUTES,
	GetGreatWorkMoves: GREAT_WORK_MOVES,
	CloseSessions: CLOSED_SESSIONS,
	Lookup: SEARCH,
	LookupPage: PAGE_REPLY,
	LookupSections: SECTIONS,
	LookupSection: SECTION_REPLY,
};

const CALLS: Record<string, z.ZodType> = { ...READS, ...Object.fromEntries(SPEC_CALLS.map(({ lua, result }) => [lua.slice(PREFIX.length), result])) };

// Test/Game.lua names each fixture <call>.<test file>-<n>.json.
function readFixtureNames(): string[] {
	try {
		return fs.readdirSync(FIXTURES).filter((name) => name.endsWith(".json"));
	} catch {
		return [];
	}
}

const FIXTURE_NAMES = readFixtureNames();

function callOf(name: string): string {
	return name.slice(0, name.indexOf("."));
}

test("every call the Lua tests record has a schema", () => {
	const unknown = [...new Set(FIXTURE_NAMES.map(callOf))].filter((call) => !(call in CALLS));

	expect(unknown, "Add each call to CALLS with the schema the bridge reads it with.").toEqual([]);
});

describe.each(Object.entries(CALLS))("%s fixtures", (call, schema) => {
	const names = FIXTURE_NAMES.filter((name) => callOf(name) === call);

	test("exist", () => {
		expect(names.length, `No ${call} fixtures. Run npm run test:lua to write them.`).toBeGreaterThan(0);
	});

	test.each(names)("%s parses with nothing dropped", (name) => {
		const json: unknown = JSON.parse(fs.readFileSync(path.join(FIXTURES, name), "utf8"));
		const result = schema.safeParse(json);

		expect(result.error?.message).toBeUndefined();
		// No defaults or transforms, so a parse that drops nothing is equal.
		expect(result.data).toEqual(json);
	});
});

function readLuaFiles(folder: string): string[] {
	return fs.readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".lua")).map((name) => fs.readFileSync(path.join(folder, name), "utf8"));
}

// Each public function is one written-out line, as the actions design says.
function readPublicFunctions(): Map<string, number> {
	const functions = new Map<string, number>();

	for (const text of readLuaFiles(SCRIPTS)) {
		for (const [, name, parameters] of text.matchAll(/^function (SentientSystems_\w+)\(([^)]*)\)/gm)) {
			functions.set(name ?? "", parameters === "" ? 0 : (parameters ?? "").split(",").length);
		}
	}

	return functions;
}

describe("the action specs", () => {
	const functions = readPublicFunctions();

	test.each(SPEC_CALLS)("$lua is a core mod function that takes the spec's arguments", ({ lua, parameters }) => {
		expect(functions.has(lua), `No function ${lua} in the core mod.`).toBe(true);

		if (parameters !== undefined) {
			expect(functions.get(lua)).toBe(parameters);
		}
	});

	test("unit_action's rows are the core mod's unit actions", () => {
		const UNKNOWN = "Unknown unit action dance. The actions are ";
		const reasons = FIXTURE_NAMES.filter((name) => callOf(name) === "UnitAction")
			.map((name) => (JSON.parse(fs.readFileSync(path.join(FIXTURES, name), "utf8")) as { reason?: string }).reason ?? "");
		const listed = reasons.find((reason) => reason.startsWith(UNKNOWN));
		const rows = "rows" in unitAction ? Object.keys(unitAction.rows) : [];

		expect(listed, "No fixture lists the unit actions. Run npm run test:lua to write it.").toBeDefined();
		expect(rows.sort()).toEqual(listed?.slice(UNKNOWN.length, -1).split(", "));
	});
});
