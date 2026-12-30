// Tests: docs/design/core/mcp-server/tools.md

import type { Client } from "@modelcontextprotocol/client";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { GameClient } from "../../src/game/client.js";
import { Logger } from "../../src/log.js";
import { MINIMAL_MODEL_STATE, MINIMAL_STATE, TILE_COLUMNS } from "../state/minimal-state.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";
import { NOT_CONNECTED, PLAYER_3, answerStash, callTool as call, connectTools } from "./tools.js";

const TREE = { nodes: [], players: [{ player: 3, researched: 0 }] };

let game: FakeGame;
let client: GameClient;

beforeEach(async () => {
	({ game, client } = await startGame());
});

function connect(player = PLAYER_3, tuner = client, logger?: Logger): Promise<Client> {
	return connectTools(tuner, player, logger);
}

function answer(values: Record<string, unknown>): void {
	answerStash(game, values);
}

describe("the player tools", () => {
	test("get_tech_tree and get_civic_tree return compact JSON for the server's player", async () => {
		answer({ "SentientSystems_GetTechTree(3)": TREE, "SentientSystems_GetCivicTree(3)": TREE });

		const mcp = await connect();

		expect(await call(mcp, "get_tech_tree")).toEqual({ text: JSON.stringify(TREE), isError: false });
		expect(await call(mcp, "get_civic_tree")).toEqual({ text: JSON.stringify(TREE), isError: false });
	});

	test("get_governor_tree returns compact JSON for the server's player", async () => {
		const tree = { governors: [] };

		answer({ "SentientSystems_GetGovernorTree(3)": tree });

		expect(await call(await connect(), "get_governor_tree")).toEqual({ text: JSON.stringify(tree), isError: false });
	});

	test("get_state and get_choices send their calls for the player, and a bad read is an error result", async () => {
		answer({ "SentientSystems_GetState(3)": {}, "SentientSystems_GetChoices(3)": {} });

		const mcp = await connect();

		expect(await call(mcp, "get_state")).toMatchObject({ text: expect.stringContaining("state JSON doesn't match") as unknown, isError: true });
		expect(await call(mcp, "get_choices")).toMatchObject({ text: expect.stringContaining("choices JSON doesn't match") as unknown, isError: true });
	});

	test("get_state gives the tiles as rows", async () => {
		answer({ "SentientSystems_GetState(3)": { ...MINIMAL_STATE, tiles: [{ x: 1, y: 2, terrain: "TERRAIN_PLAINS", visible: true }] } });

		expect(JSON.parse((await call(await connect(), "get_state")).text)).toEqual({ ...MINIMAL_MODEL_STATE, tiles: { columns: TILE_COLUMNS, rows: [[1, 2, "PLAINS", 1]] } });
	});

	test("get_choices passes the city when it is given", async () => {
		answer({ "SentientSystems_GetChoices(3, 65536)": {} });

		expect(await call(await connect(), "get_choices", { cityID: 65536 })).toMatchObject({ text: expect.stringContaining("choices JSON doesn't match") as unknown, isError: true });
		expect(game.commands.some(({ lua }) => lua === "SentientSystems_Stash(SentientSystems_GetChoices(3, 65536))")).toBe(true);
	});

	test("get_placement passes the city and the type", async () => {
		const placement = { tiles: [{ x: 1, y: 2, adjacency: { science: 2 } }], purchaseTiles: [] };

		answer({ "SentientSystems_GetPlacement(3, 65536, \"DISTRICT_CAMPUS\")": placement });

		expect(await call(await connect(), "get_placement", { cityID: 65536, type: "DISTRICT_CAMPUS" })).toEqual({ text: JSON.stringify(placement), isError: false });
	});

	test("get_trade_routes passes the city, and get_great_work_moves passes the work", async () => {
		const routes = { city: { owner: 3, id: 65536, name: "Rome" }, destinations: [] };
		const moves = { work: { index: 7, name: "Odyssey" }, from: { city: { id: 65536, name: "Rome" }, building: "BUILDING_AMPHITHEATER", slot: 0 }, moves: [] };

		answer({ "SentientSystems_GetCityRoutes(3, 65536)": routes, "SentientSystems_GetGreatWorkMoves(3, 7)": moves });

		const mcp = await connect();

		expect(await call(mcp, "get_trade_routes", { cityID: 65536 })).toEqual({ text: JSON.stringify(routes), isError: false });
		expect(await call(mcp, "get_great_work_moves", { workIndex: 7 })).toEqual({ text: JSON.stringify(moves), isError: false });
	});

	test("a tool with no player returns the source's error and sends nothing", async () => {
		const mcp = await connect(() => Promise.resolve({ ok: false, error: "No game is loaded" }));

		expect(await call(mcp, "get_state")).toEqual({ text: "No game is loaded", isError: true });
		expect(game.commands).toEqual([]);
	});
});

test("each read logs its player, tool, arguments, result, and bytes at the decisions level", async () => {
	vi.spyOn(console, "log").mockImplementation(() => {});

	const logger = new Logger("decisions", "");
	const logged = vi.spyOn(logger, "decision");

	answer({ "SentientSystems_GetTechTree(3)": TREE, "SentientSystems_GetChoices(3, 65536)": {} });

	const mcp = await connect(PLAYER_3, client, logger);
	const choices = await call(mcp, "get_choices", { cityID: 65536 });

	await call(mcp, "get_tech_tree");

	expect(logged.mock.calls).toEqual([
		["read", `get_choices: ${Buffer.byteLength(choices.text)} bytes`, { player: 3, tool: "get_choices", args: { cityID: 65536 }, ok: false, bytes: Buffer.byteLength(choices.text) }],
		["read", `get_tech_tree: ${JSON.stringify(TREE).length} bytes`, { player: 3, tool: "get_tech_tree", args: {}, ok: true, bytes: JSON.stringify(TREE).length }],
	]);
});

test("every tool answers at once when the bridge isn't connected to the game", async () => {
	const mcp = await connect(PLAYER_3, { isConnected: false } as GameClient);

	for (const [name, args] of [["get_state", {}], ["search_civilopedia", { query: "x" }], ["read_civilopedia", {}]] as const) {
		expect(await call(mcp, name, args)).toEqual(NOT_CONNECTED);
	}
});

describe("the Civilopedia tools", () => {
	const PAGE = { sectionID: "UNITS", pageID: "UNIT_SETTLER", title: "Settler" };
	const SECTION = { sectionID: "UNITS", title: "Units", groups: [] };
	const SECTIONS = { sections: [{ sectionID: "UNITS", title: "Units", pageCount: 1 }] };

	beforeEach(() => {
		answer({
			"SentientSystems_Lookup(\"settler\")": { results: [{ ...PAGE }] },
			"SentientSystems_LookupPage(\"INTRO\", \"UNITS\")": PAGE,
			"SentientSystems_LookupPage(\"UNIT_SETTLER\", nil)": PAGE,
			"SentientSystems_LookupSection(\"UNITS\")": SECTION,
			"SentientSystems_LookupSections()": SECTIONS,
		});
	});

	test("search_civilopedia searches for the query", async () => {
		expect(await call(await connect(), "search_civilopedia", { query: "settler" })).toEqual({ text: JSON.stringify({ results: [PAGE] }), isError: false });
	});

	test("read_civilopedia reads a page, a page in a section, a section, or the sections", async () => {
		const mcp = await connect();

		expect((await call(mcp, "read_civilopedia", { pageID: "UNIT_SETTLER" })).text).toBe(JSON.stringify(PAGE));
		expect((await call(mcp, "read_civilopedia", { pageID: "INTRO", sectionID: "UNITS" })).text).toBe(JSON.stringify(PAGE));
		expect((await call(mcp, "read_civilopedia", { sectionID: "UNITS" })).text).toBe(JSON.stringify(SECTION));
		expect((await call(mcp, "read_civilopedia")).text).toBe(JSON.stringify(SECTIONS));
	});

	test("a page opens with or without a player, and the log names the player there is", async () => {
		vi.spyOn(console, "log").mockImplementation(() => {});

		const logger = new Logger("decisions", "");
		const logged = vi.spyOn(logger, "decision");
		const page = { text: JSON.stringify(PAGE), isError: false };

		expect(await call(await connect(PLAYER_3, client, logger), "read_civilopedia", { pageID: "UNIT_SETTLER" })).toEqual(page);
		expect(await call(await connect(() => Promise.resolve({ ok: false, error: "No agent has a turn" }), client, logger), "read_civilopedia", { pageID: "UNIT_SETTLER" })).toEqual(page);
		expect(logged.mock.calls[0][2]).toHaveProperty("player", 3);
		expect(logged.mock.calls[1][2]).not.toHaveProperty("player");
	});

	test("a missing argument is an error result", async () => {
		expect(await call(await connect(), "search_civilopedia")).toMatchObject({ isError: true });
	});
});
