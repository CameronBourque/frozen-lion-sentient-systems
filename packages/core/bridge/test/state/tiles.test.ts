// Tests for the tile rows in state/tiles.ts, the tiles as the model reads
// them.

import { describe, expect, test } from "vitest";
import { type Tile, tileRows } from "../../src/state/tiles.js";
import { TILE_COLUMNS } from "./minimal-state.js";

function rows(...tiles: Tile[]): unknown[] {
	return tileRows(tiles).rows;
}

describe("tileRows", () => {
	test("names the columns once, most common first", () => {
		expect(tileRows([]).columns).toEqual(TILE_COLUMNS);
	});

	test("gives each tile's values in column order, with each type's prefix dropped", () => {
		const tile: Tile = {
			x: 4, y: 7, terrain: "TERRAIN_GRASS_HILLS", visible: true, continent: 2, appeal: 1, feature: "FEATURE_FOREST", owner: 0,
			resource: "RESOURCE_IRON", improvement: "IMPROVEMENT_MINE", route: "ROUTE_ANCIENT_ROAD", district: "DISTRICT_CAMPUS",
		};

		expect(rows(tile)).toEqual([[4, 7, "GRASS_HILLS", 1, 2, 1, "FOREST", 0, "IRON", "MINE", "ANCIENT_ROAD", "CAMPUS"]]);
	});

	test("stops a row after its last value, and marks a missing value in the middle with null", () => {
		expect(rows(
			{ x: 0, y: 0, terrain: "TERRAIN_OCEAN", visible: false },
			{ x: 1, y: 0, terrain: "TERRAIN_COAST", visible: true, feature: "FEATURE_ICE" },
		)).toEqual([[0, 0, "OCEAN", 0], [1, 0, "COAST", 1, null, null, "ICE"]]);
	});

	test("keeps a type with another prefix whole", () => {
		expect(rows({ x: 0, y: 0, terrain: "MOD_TERRAIN_ASH", visible: true })).toEqual([[0, 0, "MOD_TERRAIN_ASH", 1]]);
	});

	test("puts the fields few tiles have in an object at the end of the row", () => {
		const tile: Tile = { x: 2, y: 3, terrain: "TERRAIN_PLAINS", visible: true, improvement: "IMPROVEMENT_FARM", improvementPillaged: true, fallout: 4 };

		expect(rows(tile)).toEqual([[2, 3, "PLAINS", 1, null, null, null, null, null, "FARM", { improvementPillaged: true, fallout: 4 }]]);
	});
});
