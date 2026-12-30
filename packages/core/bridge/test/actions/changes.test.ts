// Tests: docs/design/core/mod/actions/changes.md

import { beforeEach, describe, expect, test, vi } from "vitest";
import { describeChanges, listenForDone, TOOK_REQUEST } from "../../src/actions/changes.js";
import type { GameClient } from "../../src/game/client.js";
import { Logger } from "../../src/log.js";
import { answerStash } from "../mcp/tools.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";

const CORE_INDEX = 130;
const GONE = { id: 7, gone: true };
const NO_BLOCKERS = { list: [], units: [] };
const WAITS = { eventMs: 200, fixedMs: 10 };

let game: FakeGame;
let client: GameClient;
let logger: Logger;

beforeEach(async () => {
	({ game, client } = await startGame([{ index: 0, name: "Main State" }, { index: CORE_INDEX, name: "SentientSystemsCore_UI" }]));
	logger = new Logger("error");
});

function done(token: number): Promise<void> {
	return game.print(CORE_INDEX, `[SENTIENTSYSTEMS] ACTION_DONE ${token}`);
}

describe("listenForDone", () => {
	test("resolves true for a line that came before the wait, or during it", async () => {
		const listener = listenForDone(client);

		await done(1);
		await vi.waitFor(() => expect(listener.wait(1, 0)).resolves.toBe(true));

		const waiting = listener.wait(2, 1000);

		await done(2);
		expect(await waiting).toBe(true);
		listener.stop();
	});

	test("resolves false when the time runs out, and ignores other tokens and lines", async () => {
		const listener = listenForDone(client);
		const waiting = listener.wait(3, 100);

		await done(4);
		await game.print(CORE_INDEX, "[SENTIENTSYSTEMS] AGENT_TURN 0");
		expect(await waiting).toBe(false);
		listener.stop();
	});

	test("ignores lines after it stops", async () => {
		const listener = listenForDone(client);

		listener.stop();
		await done(5);
		expect(await listener.wait(5, 50)).toBe(false);
	});
});

describe("describeChanges", () => {
	test("waits for the watch's line, then returns the records without shown", async () => {
		const listener = listenForDone(client);

		answerStash(game, { "SentientSystems_GetChanged(1)": { units: [GONE], cities: [], blockers: NO_BLOCKERS, shown: true } });
		await done(1);

		expect(await describeChanges(client, logger, { tool: "move_unit", player: 3, watch: { token: 1, event: "UnitMoveComplete" } }, listener, WAITS)).toBe(JSON.stringify({ units: [GONE], cities: [], blockers: NO_BLOCKERS }));
		listener.stop();
	});

	test("waits a fixed time for a watch with no event", async () => {
		const listener = listenForDone(client);

		answerStash(game, { "SentientSystems_GetChanged(2)": { units: [GONE], cities: [], blockers: NO_BLOCKERS, shown: true } });

		expect(await describeChanges(client, logger, { tool: "unit_action", player: 3, watch: { token: 2 } }, listener, WAITS)).toBe(JSON.stringify({ units: [GONE], cities: [], blockers: NO_BLOCKERS }));
		listener.stop();
	});

	test("keeps shown false and warns when the line never came", async () => {
		const listener = listenForDone(client);
		const warn = vi.spyOn(logger, "warn");

		answerStash(game, { "SentientSystems_GetChanged(3)": { units: [GONE], cities: [], blockers: NO_BLOCKERS, shown: false } });

		expect(await describeChanges(client, logger, { tool: "move_unit", player: 3, watch: { token: 3, event: "UnitMoveComplete" } }, listener, WAITS)).toBe(JSON.stringify({ units: [GONE], cities: [], blockers: NO_BLOCKERS, shown: false }));
		expect(warn).toHaveBeenCalledWith("action_late", expect.stringContaining("move_unit"), { tool: "move_unit", player: 3, token: 3 });
		listener.stop();
	});

	test("falls back to the took-the-request text and warns when the records can't be read", async () => {
		const listener = listenForDone(client);
		const warn = vi.spyOn(logger, "warn");

		game.onCommand = () => ({ error: "no open watch 4" });

		expect(await describeChanges(client, logger, { tool: "unit_action", player: 3, watch: { token: 4 } }, listener, WAITS)).toBe(TOOK_REQUEST);
		expect(warn).toHaveBeenCalledWith("action_changes_failed", expect.stringContaining("unit_action"), expect.objectContaining({ tool: "unit_action", player: 3, token: 4 }));
		listener.stop();
	});
});
