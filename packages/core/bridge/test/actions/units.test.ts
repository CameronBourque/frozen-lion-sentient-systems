// Tests for units.ts, against the fake game.

import { beforeEach, describe, expect, test } from "vitest";
import { runAction } from "../../src/actions/actions.js";
import { unitAction } from "../../src/actions/units.js";
import type { GameClient } from "../../src/game/client.js";
import { QUIET } from "../mcp/tools.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";

const FAILED = "{\"ok\":false,\"reason\":\"The unit has no moves left.\"}";

describe("unit actions", () => {
	let game: FakeGame;
	let client: GameClient;

	beforeEach(async () => {
		({ game, client } = await startGame());
	});

	function answer(call: string, json: string): void {
		const stash = `SentientSystems_Stash(${call})`;

		game.onCommand = (_stateIndex, lua) => ({ [stash]: { output: ["1"] }, "SentientSystems_PrintPiece(1)": { output: [json] } })[lua] ?? {};
	}

	test("unit_action asks the core mod for a stance", async () => {
		answer("SentientSystems_UnitAction(0, 6160397, \"fortify\", nil, nil, nil)", "{\"ok\":true}");

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 6160397, action: "fortify" })).toEqual({ ok: true });
	});

	test("unit_action asks for a great person's activation with no argument", async () => {
		answer("SentientSystems_UnitAction(0, 5898263, \"activate\", nil, nil, nil)", "{\"ok\":true}");

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 5898263, action: "activate" })).toEqual({ ok: true });
	});

	test("unit_action asks for a religious order with no argument", async () => {
		answer("SentientSystems_UnitAction(0, 3801115, \"found_religion\", nil, nil, nil)", "{\"ok\":true}");

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 3801115, action: "found_religion" })).toEqual({ ok: true });
	});

	test("unit_action passes the tile of an attack", async () => {
		answer("SentientSystems_UnitAction(0, 4456460, \"attack\", 38, 38, nil)", "{\"ok\":true}");

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 4456460, action: "attack", x: 38, y: 38 })).toEqual({ ok: true });
	});

	test("unit_action asks for a builder job on the unit's tile with no argument", async () => {
		answer("SentientSystems_UnitAction(0, 7405612, \"clear_fallout\", nil, nil, nil)", "{\"ok\":true}");

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 7405612, action: "clear_fallout" })).toEqual({ ok: true });
	});

	test("unit_action passes the tile and the device of a strike", async () => {
		answer("SentientSystems_UnitAction(0, 9371649, \"wmd_strike\", 50, 30, \"WMD_THERMONUCLEAR_DEVICE\")", "{\"ok\":true}");

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9371649, action: "wmd_strike", x: 50, y: 30, device: "WMD_THERMONUCLEAR_DEVICE" })).toEqual({ ok: true });
	});

	test("unit_action passes an improvement as text", async () => {
		answer("SentientSystems_UnitAction(0, 9437197, \"improve\", nil, nil, \"IMPROVEMENT_FARM\")", "{\"ok\":true}");

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9437197, action: "improve", improvement: "IMPROVEMENT_FARM" })).toEqual({ ok: true });
	});

	test("unit_action passes the route of a road as text", async () => {
		answer("SentientSystems_UnitAction(0, 9437197, \"build_road\", nil, nil, \"ROUTE_RAILROAD\")", "{\"ok\":true}");

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9437197, action: "build_road", route: "ROUTE_RAILROAD" })).toEqual({ ok: true });
	});

	test("unit_action passes a road with no route, a job, and an upgrade, with no type", async () => {
		answer("SentientSystems_UnitAction(0, 9437197, \"build_road\", nil, nil, nil)", "{\"ok\":true}");
		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9437197, action: "build_road" })).toEqual({ ok: true });

		answer("SentientSystems_UnitAction(0, 9437197, \"harvest\", nil, nil, nil)", "{\"ok\":true}");
		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9437197, action: "harvest" })).toEqual({ ok: true });

		answer("SentientSystems_UnitAction(0, 9437197, \"add_production\", nil, nil, nil)", "{\"ok\":true}");
		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9437197, action: "add_production" })).toEqual({ ok: true });

		answer("SentientSystems_UnitAction(0, 9437197, \"upgrade\", nil, nil, nil)", "{\"ok\":true}");
		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9437197, action: "upgrade" })).toEqual({ ok: true });
	});

	test("unit_action passes the tile of an air move and a priority target", async () => {
		answer("SentientSystems_UnitAction(0, 9306120, \"rebase\", 43, 38, nil)", "{\"ok\":true}");

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9306120, action: "rebase", x: 43, y: 38 })).toEqual({ ok: true });

		answer("SentientSystems_UnitAction(0, 9306120, \"priority_target\", 44, 39, nil)", "{\"ok\":true}");
		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9306120, action: "priority_target", x: 44, y: 39 })).toEqual({ ok: true });
	});

	test("unit_action passes the unit to join as a number", async () => {
		answer("SentientSystems_UnitAction(0, 9437197, \"form_corps\", nil, nil, 9502792)", "{\"ok\":true}");
		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9437197, action: "form_corps", with: 9502792 })).toEqual({ ok: true });

		answer("SentientSystems_UnitAction(0, 9437197, \"exit_formation\", nil, nil, nil)", "{\"ok\":true}");
		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 9437197, action: "exit_formation" })).toEqual({ ok: true });
	});

	test("unit_action passes a promotion as text, with its quotes escaped", async () => {
		answer("SentientSystems_UnitAction(0, 5636113, \"promote\", nil, nil, \"PROMOTION_\\034HULL\")", FAILED);

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 5636113, action: "promote", promotion: "PROMOTION_\"HULL" })).toEqual({ ok: false, reason: "The unit has no moves left." });
	});

	test("unit_action sends only the field its order takes", async () => {
		answer("SentientSystems_UnitAction(0, 5636113, \"promote\", nil, nil, \"PROMOTION_BATTLECRY\")", "{\"ok\":true}");

		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 5636113, action: "promote", promotion: "PROMOTION_BATTLECRY", device: "WMD_NUCLEAR_DEVICE" })).toEqual({ ok: true });
	});

	test("unit_action refuses an order it doesn't have, and sends nothing", async () => {
		expect(await runAction({ client, logger: QUIET }, unitAction, 0, { unitID: 5636113, action: "dance" })).toEqual({ ok: false, reason: "unit_action has no action dance." });
		expect(game.commands).toEqual([]);
	});
});
