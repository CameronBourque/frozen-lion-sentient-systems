// Contract tests: docs/rules/testing.md

import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import type { z } from "zod";
import { ACTION_RESULT } from "../src/actions/actions.js";
import { CHANGED } from "../src/actions/changes.js";
import { END_TURN_RESULT } from "../src/actions/turn.js";
import { CHOICES } from "../src/choices/choices.js";
import { GAME } from "../src/game/game.js";
import { PAGE_REPLY, SEARCH, SECTION_REPLY, SECTIONS } from "../src/lookup/lookup.js";
import { METRICS } from "../src/metrics/metrics.js";
import { REPLAY } from "../src/metrics/replay.js";
import { PLACEMENT } from "../src/placement/placement.js";
import { CITY_ROUTES } from "../src/state/city-routes.js";
import { GREAT_WORK_MOVES } from "../src/state/great-work-moves.js";
import { STATE } from "../src/state/state.js";
import { GOVERNOR_TREE } from "../src/trees/governors.js";
import { TREE } from "../src/trees/research.js";

const FIXTURES = path.join(import.meta.dirname, "lua-fixtures");

const CALLS: Record<string, z.ZodType> = {
	GetGame: GAME,
	GetState: STATE,
	GetChoices: CHOICES,
	GetTechTree: TREE,
	GetCivicTree: TREE,
	GetGovernorTree: GOVERNOR_TREE,
	GetPlacement: PLACEMENT,
	GetMetrics: METRICS,
	GetReplayData: REPLAY,
	MoveUnit: ACTION_RESULT,
	UnitAction: ACTION_RESULT,
	GetChanged: CHANGED,
	EndTurn: END_TURN_RESULT,
	GetCityRoutes: CITY_ROUTES,
	GetGreatWorkMoves: GREAT_WORK_MOVES,
	Lookup: SEARCH,
	LookupPage: PAGE_REPLY,
	LookupSections: SECTIONS,
	LookupSection: SECTION_REPLY,
};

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
