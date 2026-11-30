// Tests for preset/terms.ts: the accepts on the two terms screens, through the
// fake game.

import { beforeEach, expect, test, vi } from "vitest";
import { Logger } from "../../src/log.js";
import { acceptTermsScreens } from "../../src/preset/terms.js";
import type { TunerClient } from "../../src/tuner/client.js";
import { type CommandResult, type FakeGame, type FakeState, startGame } from "../tuner/fake-game.js";

const INTRO = 2;
const MY2K = 5;
const MAIN_MENU: FakeState[] = [{ index: 0, name: "Main State" }, { index: MY2K, name: "My2K" }];
// The copyright screen's state, whose ContextPtr:GetID() isn't its name.
const COPYRIGHT: FakeState = { index: INTRO, name: "IntroScreen", contextId: "Intro" };

let game: FakeGame;
let client: TunerClient;
let logger: Logger;

beforeEach(() => {
	logger = new Logger("error");
});

// Starts the fake game with the states. Each state answers with its own
// reply, and a state with no reply prints nothing.
async function startWith(states: FakeState[], replies: Record<number, CommandResult>): Promise<void> {
	({ game, client } = await startGame(states));
	game.onCommand = (stateIndex) => replies[stateIndex] ?? {};
}

test("a hidden 2K panel and no copyright screen log nothing", async () => {
	await startWith(MAIN_MENU, { [MY2K]: { output: ["hidden"] } });
	const info = vi.spyOn(logger, "info");
	const warn = vi.spyOn(logger, "warn");

	await acceptTermsScreens(client, logger);

	expect(game.commands.map(({ stateIndex }) => stateIndex)).toEqual([MY2K]);
	expect(info).not.toHaveBeenCalled();
	expect(warn).not.toHaveBeenCalled();
});

test("accepts both screens, the copyright screen first", async () => {
	await startWith([...MAIN_MENU, COPYRIGHT], { [INTRO]: { output: ["accepted"] }, [MY2K]: { output: ["accepted"] } });
	const info = vi.spyOn(logger, "info");

	await acceptTermsScreens(client, logger);

	expect(game.commands.map(({ stateIndex }) => stateIndex)).toEqual([INTRO, MY2K]);
	expect(game.commands[0]?.lua).toContain("AcceptEULA()");
	expect(game.commands[1]?.lua).toContain("FiraxisLive.My2KLegalResponse(agree)");
	expect(info.mock.calls).toEqual([
		["terms_accepted", "Accepted the copyright screen", { screen: "copyright" }],
		["terms_accepted", "Accepted the 2K legal screen", { screen: "legal" }],
	]);
});

test("a saved copyright accept logs nothing", async () => {
	await startWith([...MAIN_MENU, COPYRIGHT], { [INTRO]: { output: ["saved"] }, [MY2K]: { output: ["hidden"] } });
	const info = vi.spyOn(logger, "info");

	await acceptTermsScreens(client, logger);

	expect(info).not.toHaveBeenCalled();
});

test("logs another 2K dialog that it closed", async () => {
	await startWith(MAIN_MENU, { [MY2K]: { output: ["other"] } });
	const info = vi.spyOn(logger, "info");

	await acceptTermsScreens(client, logger);

	expect(info).toHaveBeenCalledWith("my2k_closed", "Closed a 2K dialog that wasn't the legal screen", { screen: "legal" });
});

test("warns when the game refuses the 2K accept", async () => {
	await startWith(MAIN_MENU, { [MY2K]: { output: ["refused"] } });
	const warn = vi.spyOn(logger, "warn");

	await acceptTermsScreens(client, logger);

	expect(warn).toHaveBeenCalledWith("terms_failed", "The game refused the accept on the 2K legal screen, so it waits for a click", { screen: "legal" });
});

test("warns about a Lua error and goes on to the next screen", async () => {
	await startWith([...MAIN_MENU, COPYRIGHT], { [INTRO]: { luaError: "attempt to call a nil value" }, [MY2K]: { output: ["accepted"] } });
	const warn = vi.spyOn(logger, "warn");
	const info = vi.spyOn(logger, "info");

	await acceptTermsScreens(client, logger);

	expect(warn).toHaveBeenCalledWith("terms_failed", expect.stringMatching(/^The accept on the copyright screen failed in the game: /), { screen: "copyright" });
	expect(info).toHaveBeenCalledWith("terms_accepted", "Accepted the 2K legal screen", { screen: "legal" });
});
