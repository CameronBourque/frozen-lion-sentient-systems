// Tests: docs/design/core/bridge/game-client.md#menu-steps

import { expect, test } from "vitest";
import { Tag } from "../../src/tuner/framing.js";
import { startGame } from "../tuner/fake-game.js";

const MAIN_MENU = [{ index: 0, name: "Main State" }, { index: 24, name: "MainMenu" }];

test("isUp is true once the game lists the main menu's state", async () => {
	const { game, client } = await startGame([{ index: 0, name: "Main State" }]);

	expect(await client.menu.isUp()).toBe(false);
	game.states = MAIN_MENU;
	expect(await client.menu.isUp()).toBe(true);
});

test("isUp is false while the game doesn't answer the state list", async () => {
	const { game, client } = await startGame(MAIN_MENU);

	game.silentTags.add(Tag.StateList);

	expect(await client.menu.isUp()).toBe(false);
});

test("a terms screen that isn't up replies closed", async () => {
	const { client } = await startGame(MAIN_MENU);

	expect(await client.menu.acceptCopyright()).toBe("closed");
	expect(await client.menu.acceptLegal()).toBe("closed");
});
