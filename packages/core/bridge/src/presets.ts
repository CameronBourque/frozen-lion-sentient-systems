// The test presets in presets/, which npm run preset starts from the main
// menu. docs/design/testing.md#presets has the table.

import { z } from "zod";
import { type YamlResult, parseYaml } from "./files/yaml.js";

// A game type name, which the launcher hashes with DB.MakeHash.
function typeName(prefix: string) {
	return z.string().regex(new RegExp(`^${prefix}_[A-Z0-9_]+$`), `Needs a type name that starts with ${prefix}_`);
}

const SEED = z.int().min(0);

// Keyed by the config IDs in the game's SetupParameters.xml, so each field
// names the value the launcher writes. A field left out keeps the game's
// default. Strict, so a misspelled ID is an error.
const MAP = z.strictObject({
	MAP_SCRIPT: z.string().regex(/^\w+\.lua$/, "Needs a map script file, such as Pangaea.lua"),
	MAP_SIZE: typeName("MAPSIZE"),
	RANDOM_SEED: SEED.describe("The map seed"),
});

const GAME = z.strictObject({
	RULESET: typeName("RULESET"),
	GAME_HANDICAP: typeName("DIFFICULTY").describe("The difficulty, for the game and for each player"),
	GAME_SPEED_TYPE: typeName("GAMESPEED"),
	GAME_SYNC_RANDOM_SEED: SEED.describe("The game random seed"),
	CITY_STATE_COUNT: z.int().min(0).optional(),
	GAME_NO_BARBARIANS: z.boolean().optional(),
	GAME_REALISM: z.int().min(0).max(4).optional().describe("The disaster intensity"),
});

const PLAYERS = z.strictObject({
	// The core mod plays each human slot, and a single-player game has one.
	agents: z.literal(1),
	ais: z.int().min(1),
});

// The Gameplay user options that the game's options screen sets. Its choices
// are 1 to 10, 50, 100, and 999999 for all.
const AUTOSAVE = z.strictObject({
	frequency: z.int().min(1).describe("Turns between autosaves, the AutoSaveFrequency option"),
	keepCount: z.int().min(1).describe("Autosaves the game keeps, the AutoSaveKeepCount option"),
});

const PRESET = z.strictObject({
	map: MAP,
	game: GAME,
	players: PLAYERS,
	autosave: AUTOSAVE.optional(),
});

export type Preset = z.infer<typeof PRESET>;

export function parsePreset(text: string): YamlResult<Preset> {
	return parseYaml(text, PRESET);
}
