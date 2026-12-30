// Shared schemas: docs/design/core/bridge/reads.md

import { z } from "zod";

export const CITY_ID = z.object({ owner: z.number(), id: z.number() });

export const CITY_REF = CITY_ID.extend({ name: z.string().describe("In the game's language.") });

// No owner, because the player is the owner.
export const OWN_CITY_REF = CITY_REF.omit({ owner: true });

export const GREAT_WORK_SLOT_REF = z.object({
	city: OWN_CITY_REF,
	building: z.string().describe("The type of the building that holds the slot."),
	slot: z.number().describe("The slot's index in its building."),
});

// A schema spreads its shape, so x and y stay flat in the JSON.
export const POSITION = z.object({ x: z.number(), y: z.number() });

export type Position = z.infer<typeof POSITION>;

// Built from SentientSystems_GetShownPlayer in the mod.
export const PLAYER_ENTRY = z.object({
	player: z.number().optional(),
	unmet: z.literal(true).optional().describe("There in place of player for one that the player hasn't met."),
});

export const AGE = z.enum(["dark", "normal", "golden", "heroic"]);

// SENTIENTSYSTEMS_RESOLUTION_OPTIONS in the mod lists the same two.
export const RESOLUTION_OPTION = z.enum(["A", "B"]);

export type ResolutionOption = z.infer<typeof RESOLUTION_OPTION>;

export type PurchaseYield = "gold" | "faith";

const BOOST = z.object({
	percent: z.number().describe("The share of the cost that the boost gives."),
	trigger: z.string().describe("The trigger's text, in the game's language."),
	triggered: z.boolean(),
});

// Built by reader.Option in SentientSystemsCore_ChoicesResearch.lua.
export const RESEARCH_ITEM = z.object({
	type: z.string().describe("Such as TECH_SAILING or CIVIC_CRAFTSMANSHIP."),
	cost: z.number(),
	turns: z.number(),
	progress: z.number().optional().describe("There once it is above 0."),
	boost: BOOST.optional().describe("Left out for one with no boost."),
	unlocks: z.array(z.string()).optional().describe(
		"What it unlocks, by type, such as UNIT_GALLEY or POLICY_AGOGE. Left out when the game's unlocks file is missing.",
	),
	description: z.string().optional().describe(
		"The special unlock the screen shows as a star, in the game's language. Left out for one without it.",
	),
	recommended: z.literal(true).optional().describe(
		"True when the game's advisor recommends it. Left out otherwise.",
	),
	queue: z.number().optional().describe(
		"Its place in the research queue, from 1 for the one in research, as the chooser and the tree screen number it. Left out when it isn't queued.",
	),
});

export const YIELD_AMOUNT = z.object({ type: z.string().describe("A yield type, such as YIELD_CULTURE."), amount: z.number() });

export const ROUTE_END = z.object({
	yields: z.array(YIELD_AMOUNT.extend({
		amount: z.number().describe("Rounded to one decimal, as the chooser shows it."),
	})).describe("What this end of the route receives. Yields of zero are left out."),
	pressure: z.object({
		religion: z.string().describe("Such as RELIGION_BUDDHISM."),
		amount: z.number(),
	}).optional().describe(
		"The religious pressure this end receives from the origin's majority religion. Left out when there is none.",
	),
});

// A yield can be left out.
export const YIELDS = z.object({
	food: z.number().optional(),
	production: z.number().optional(),
	gold: z.number().optional(),
	science: z.number().optional(),
	culture: z.number().optional(),
	faith: z.number().optional(),
});

// Built in SentientSystemsCore_StateBlockers.lua.
export const BLOCKERS = z.object({
	list: z.array(z.object({
		type: z.string().describe("Such as ENDTURN_BLOCKING_RESEARCH."),
		choice: z.string().optional().describe(
			"The key in the choices that resolves the blocker, such as techs. It's left out for the unit blockers and for the values that no UI file names.",
		),
	})).describe(
		"Each end-turn blocker once, in the game's order. The first one is the Next Turn button's prompt.",
	),
	units: z.array(z.number()).describe(
		"The IDs of the player's units that need orders: those with moves left and no standing order, such as fortify or a held concert. The list comes from the units, because the game updates its unit blockers only on its own events.",
	),
});
