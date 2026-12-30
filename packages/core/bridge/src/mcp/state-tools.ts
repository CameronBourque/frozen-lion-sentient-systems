// Read tools: docs/design/core/mcp-server/tools.md

import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { readChoices } from "../choices/choices.js";
import type { GameClient, StashResult } from "../game/client.js";
import { lookup, lookupPage, lookupSection, lookupSections } from "../lookup/lookup.js";
import { readPlacement } from "../placement/placement.js";
import { readCityRoutes } from "../state/city-routes.js";
import { readGreatWorkMoves } from "../state/great-work-moves.js";
import { type ModelState, modelState, readState } from "../state/state.js";
import { readGovernorTree } from "../trees/governors.js";
import { readCivicTree, readTechTree } from "../trees/research.js";
import type { ToolContext } from "./context.js";
import type { PlayerResult } from "./player.js";
import { errorResult, findPlayer, readFromGame, type ReadResult, toolResult } from "./results.js";

const GET_STATE = `Read your empire and everything you can see, as JSON. Each turn message already holds it as the turn began, and each action's result shows what it changed. It's large, so call it only when a decision needs something neither shows.

It holds your cities, units, revealed tiles, rivals you can see, diplomacy, religion, great people, governors, trade, espionage, the scoreboard, and victory progress. Fog of war applies: rivals' units are only those you see now, and tiles are only those you have revealed.

Positions are x and y on a hex map. x grows to the east and y grows to the north, so a bigger y is farther north. Odd rows sit half a tile east of even rows, so a tile's neighbours in the rows above and below are at x and x + 1 on an odd row, and at x - 1 and x on an even row.

turn is the current turn. When it hasn't changed since your last end_turn, the game cancelled the end of your turn, such as when a unit's move stopped short, so finish the turn and end it again.

blockers.list holds what stops the turn from ending, first one first. Each has choice, the key in get_choices that resolves it. blockers.units holds the IDs of units that still need orders.`;

const GET_CHOICES = `Read the legal options for every decision you can make now, as JSON.

It covers what each city can produce or buy, techs and civics, policies and governments, pantheon and religion beliefs, envoys, great people, governor titles, spy missions, trade routes, artifacts, dedications, emergencies, city fates, and the World Congress.

Pick from these options when you act. A key that a blocker in get_state names is the choice that resolves it. An option the game greys out has blocked, with the game's reasons.

production and purchases have an entry for each city, which makes them the largest part. Give cityID to list only that city in them, such as when you choose one city's production.`;

const GET_PLACEMENT = `Read where a city can place one district or wonder, as JSON. Call it before you build a district or wonder.

tiles are the city's own tiles where it can go now. purchaseTiles are tiles the city could buy for it. A district's tile has adjacency, its bonus by yield. Wonders and tiles with no bonus leave adjacency out.`;

const TREE_NOTES = `Each node has its status: researched, current, ready, or blocked. turns is the turns left at your current rate. In Tech and Civic Shuffle mode, a node you haven't revealed shows as ? and a number.

players lists you and each player you have met, with how many nodes they have researched.`;

const GET_TECH_TREE = `Read the whole tech tree as the tree screen shows it, as JSON. Use it to plan research further ahead than get_choices, which lists only the techs you can pick now.

${TREE_NOTES}`;

const GET_CIVIC_TREE = `Read the whole civic tree as the tree screen shows it, as JSON. Use it to plan civics further ahead than get_choices, which lists only the civics you can pick now.

${TREE_NOTES}`;

const GET_GOVERNOR_TREE = `Read every governor and their whole promotion tree as the Governors panel shows them, as JSON. Use it to choose which governor to appoint and to plan promotions further ahead than get_choices, which lists only what you can do now.

governors lists your appointed governors, then the ones you could still appoint. Each promotion has its status: held, available, or locked. requires lists the promotions it follows, and it needs any one of them. It is empty without Rise and Fall.`;

const GET_TRADE_ROUTES = `Read every trade route one of your cities could start, as JSON, as the Trade Overview's Available Routes tab lists them. Use it to pick the destination of a trader in the city, or to plan where to build or send a trader. It needs no trader in the city.

Your own cities come first. Each destination has its distance, what the origin and the destination each receive, any religious pressure, and whether a city-state quest completes. get_choices' tradeRoutes lists the idle traders, each with its city.`;

const GET_GREAT_WORK_MOVES = `Read the slots one of your great works can move to, as JSON, as the Great Works screen lights them up when you pick the work up. Call it before you move a great work.

from is the work's slot now. A move with swap trades places with the work already there. moves is empty when the work can't move, such as art that is still locked.`;

const SEARCH_CIVILOPEDIA = `Search the Civilopedia for a rule, unit, building, district, improvement, civilization, leader, belief, policy, or concept, as JSON. Returns up to 10 pages, best match first, each with its sectionID, pageID, title, and a snippet.

Open a result with read_civilopedia and its pageID. A game object's pageID is its type, such as UNIT_SETTLER, so you can also read a type from the state directly.`;

const READ_CIVILOPEDIA = `Open the Civilopedia by ID, as JSON. Use it for exact stats, costs, requirements, and rules instead of guessing.

- pageID: returns that page's text, as the Civilopedia shows it. A game object's pageID is its type, such as UNIT_SETTLER or DISTRICT_CAMPUS. Add sectionID only when a pageID is in more than one section, such as INTRO.
- sectionID alone: lists that section's pages by group.
- Neither: lists the sections.`;

export function registerStateTools(server: McpServer, context: ToolContext): void {
	const { client } = context;

	server.registerTool("get_state", { description: GET_STATE }, () => readForPlayer(context, "get_state", {}, (playerID) => readModelState(client, playerID)));
	server.registerTool("get_choices", {
		description: GET_CHOICES,
		inputSchema: z.object({
			cityID: z.int().optional().describe("One of your cities' id, from get_state. Leave it out for every city."),
		}),
	}, ({ cityID }) => readForPlayer(context, "get_choices", { cityID }, (playerID) => readChoices(client, playerID, cityID)));
	server.registerTool("get_placement", {
		description: GET_PLACEMENT,
		inputSchema: z.object({
			cityID: z.int().describe("The city's id, from get_state."),
			type: z.string().describe("The district or wonder, such as DISTRICT_CAMPUS or BUILDING_STONEHENGE."),
		}),
	}, ({ cityID, type }) => readForPlayer(context, "get_placement", { cityID, type }, (playerID) => readPlacement(client, playerID, cityID, type)));
	server.registerTool("get_tech_tree", { description: GET_TECH_TREE }, () => readForPlayer(context, "get_tech_tree", {}, (playerID) => readTechTree(client, playerID)));
	server.registerTool("get_civic_tree", { description: GET_CIVIC_TREE }, () => readForPlayer(context, "get_civic_tree", {}, (playerID) => readCivicTree(client, playerID)));
	server.registerTool("get_governor_tree", { description: GET_GOVERNOR_TREE }, () => readForPlayer(context, "get_governor_tree", {}, (playerID) => readGovernorTree(client, playerID)));
	server.registerTool("get_trade_routes", {
		description: GET_TRADE_ROUTES,
		inputSchema: z.object({ cityID: z.int().describe("The id of one of your cities, from get_state.") }),
	}, ({ cityID }) => readForPlayer(context, "get_trade_routes", { cityID }, (playerID) => readCityRoutes(client, playerID, cityID)));
	server.registerTool("get_great_work_moves", {
		description: GET_GREAT_WORK_MOVES,
		inputSchema: z.object({ workIndex: z.int().describe("The work's index, from greatWorks.slots[].work.index in get_state.") }),
	}, ({ workIndex }) => readForPlayer(context, "get_great_work_moves", { workIndex }, (playerID) => readGreatWorkMoves(client, playerID, workIndex)));
	server.registerTool("search_civilopedia", {
		description: SEARCH_CIVILOPEDIA,
		inputSchema: z.object({
			query: z.string().min(1).describe("Words to find, such as campus adjacency or Gilgamesh."),
		}),
	}, ({ query }) => readForAnyone(context, "search_civilopedia", { query }, () => lookup(client, query)));
	server.registerTool("read_civilopedia", {
		description: READ_CIVILOPEDIA,
		inputSchema: z.object({
			pageID: z.string().min(1).optional().describe("The page to open, such as UNIT_SETTLER."),
			sectionID: z.string().min(1).optional().describe("The section, such as UNITS or CONCEPTS."),
		}),
	}, ({ pageID, sectionID }) => readForAnyone(context, "read_civilopedia", { pageID, sectionID }, () => readCivilopedia(client, pageID, sectionID)));
}

type ReadArgs = Record<string, unknown>;

function readForPlayer(context: ToolContext, tool: string, args: ReadArgs, read: (playerID: number) => Promise<ReadResult>): Promise<CallToolResult> {
	return logRead(context, tool, args, async (found) => found.ok ? toolResult(await read(found.playerID)) : errorResult(found.error));
}

// The Civilopedia is the same for every player, so it opens with none too.
function readForAnyone(context: ToolContext, tool: string, args: ReadArgs, read: () => Promise<ReadResult>): Promise<CallToolResult> {
	return logRead(context, tool, args, () => readFromGame(context.client, read));
}

// The bytes show how much each read adds to the turn's conversation.
async function logRead({ client, player, logger }: ToolContext, tool: string, args: ReadArgs, read: (found: PlayerResult) => Promise<CallToolResult>): Promise<CallToolResult> {
	const found = await findPlayer(client, player);
	const result = await read(found);
	const bytes = result.content.filter((part) => part.type === "text").reduce((total, part) => total + Buffer.byteLength(part.text), 0);

	logger.decision("read", `${tool}: ${bytes} bytes`, { ...(found.ok ? { player: found.playerID } : {}), tool, args, ok: result.isError !== true, bytes });

	return result;
}

async function readModelState(client: GameClient, playerID: number): Promise<StashResult<ModelState>> {
	const read = await readState(client, playerID);

	return read.ok ? { ...read, value: modelState(read.value) } : read;
}

function readCivilopedia(client: GameClient, pageID?: string, sectionID?: string): ReturnType<typeof lookupPage | typeof lookupSection | typeof lookupSections> {
	if (pageID !== undefined) {
		return lookupPage(client, pageID, sectionID);
	}

	return sectionID === undefined ? lookupSections(client) : lookupSection(client, sectionID);
}
