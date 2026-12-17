// Lookup: docs/design/core/mod/civilopedia.md

import { z } from "zod";
import { luaCall } from "../lua.js";
import { readStash, type StashResult } from "../stash.js";
import type { TunerClient } from "../tuner/client.js";

const SECTION_ID = z.string().describe("Such as UNITS or CONCEPTS.");
const PAGE_ID = z.string().describe("Such as UNIT_SETTLER or MOVEMENT_1. A game object's page ID is its type.");

const SEARCH_RESULT = z.object({
	sectionID: SECTION_ID,
	pageID: PAGE_ID,
	title: z.string().describe("In the game's language."),
	snippet: z.string().optional().describe(
		"The text around the match, or the page's first sentence. Left out for a page with no text.",
	),
});

export const SEARCH = z.object({
	results: z.array(SEARCH_RESULT).describe("At most 10, best match first."),
});

export type Search = z.infer<typeof SEARCH>;

const PAGE = z.object({
	sectionID: SECTION_ID,
	pageID: PAGE_ID,
	title: z.string().describe("In the game's language."),
	text: z.string().optional().describe(
		"The page as the game's Civilopedia shows it, without history, with ## headings for its boxes and parts and - lines for their entries. Left out for an empty page.",
	),
});

export type Page = z.infer<typeof PAGE>;

export const SECTIONS = z.object({
	sections: z.array(z.object({
		sectionID: SECTION_ID,
		title: z.string().describe("In the game's language."),
		pageCount: z.number(),
	})).describe("In the game's order."),
});

export type Sections = z.infer<typeof SECTIONS>;

const SECTION = z.object({
	sectionID: SECTION_ID,
	title: z.string().describe("In the game's language."),
	groups: z.array(z.object({
		title: z.string().optional().describe("Such as Combat or Movement. Left out for the pages with no group, which come first."),
		pages: z.array(z.object({ pageID: PAGE_ID, title: z.string() })),
	})).describe("The section's pages by group, in the game's order."),
});

export type Section = z.infer<typeof SECTION>;

const NOT_FOUND = z.object({ error: z.string() });

// The contract test reads the page call's fixtures with it.
export const PAGE_REPLY = z.union([PAGE, NOT_FOUND]);

export const SECTION_REPLY = z.union([SECTION, NOT_FOUND]);

function failNotFound<T extends object>(result: StashResult<T | { error: string }>): StashResult<T> {
	if (result.ok && "error" in result.value) {
		return { ok: false, error: result.value.error };
	}

	return result as StashResult<T>;
}

export function lookup(client: TunerClient, query: string): Promise<StashResult<Search>> {
	return readStash(client, luaCall("SentientSystems_Lookup", query), SEARCH, "lookup");
}

// The section is needed only for a page ID such as INTRO that repeats.
export async function lookupPage(client: TunerClient, pageID: string, sectionID?: string): Promise<StashResult<Page>> {
	return failNotFound(await readStash(client, luaCall("SentientSystems_LookupPage", pageID, sectionID), PAGE_REPLY, "Civilopedia page"));
}

export function lookupSections(client: TunerClient): Promise<StashResult<Sections>> {
	return readStash(client, "SentientSystems_LookupSections()", SECTIONS, "Civilopedia sections");
}

export async function lookupSection(client: TunerClient, sectionID: string): Promise<StashResult<Section>> {
	return failNotFound(await readStash(client, luaCall("SentientSystems_LookupSection", sectionID), SECTION_REPLY, "Civilopedia section"));
}
