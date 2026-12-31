// Tests for turn.ts, against the fake game.

import { describe, expect, test, vi } from "vitest";
import { runAction } from "../../src/actions/actions.js";
import { voteInCongress } from "../../src/actions/congress.js";
import { setResearch } from "../../src/actions/research.js";
import { endTurn } from "../../src/actions/turn.js";
import { Logger } from "../../src/log.js";
import { QUIET, answerStash } from "../mcp/tools.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const SET_CHECKPOINT = new RegExp(`^SentientSystems_SetCheckpoint\\("(${UUID})"\\)$`);

// The calls the game got, without the reads of their results.
function calls(game: FakeGame): string[] {
	return game.commands.flatMap(({ lua }) => /^SentientSystems_Stash\((.*)\)$/s.exec(lua)?.[1] ?? []);
}

describe("the end turn spec", () => {
	test.each([
		{ force: undefined, lua: "SentientSystems_EndTurn(0, false)" },
		{ force: true, lua: "SentientSystems_EndTurn(0, true)" },
	])("sends force as $force", async ({ force, lua }) => {
		const { game, client } = await startGame();

		answerStash(game, { [lua]: { ok: true } });

		expect(await runAction({ client, logger: QUIET }, endTurn, 0, { force })).toEqual({ ok: true });
	});

	test("reads the blockers a forced end skipped", async () => {
		const { game, client } = await startGame();
		const skipped = { list: [{ type: "ENDTURN_BLOCKING_RESEARCH", choice: "techs" }], units: [131073] };

		answerStash(game, { "SentientSystems_EndTurn(0, true)": { ok: true, skipped } });

		expect(await runAction({ client, logger: QUIET }, endTurn, 0, { force: true })).toEqual({ ok: true, skipped });
	});
});

describe("the checkpoint before a turn ends", () => {
	test("is a new ID for each end turn", async () => {
		const { game, client } = await startGame();

		answerStash(game, { "SentientSystems_EndTurn(0, false)": { ok: true } });
		await runAction({ client, logger: QUIET }, endTurn, 0, {});
		await runAction({ client, logger: QUIET }, endTurn, 0, {});

		const [first, end, second, ...rest] = calls(game);

		expect(first).toMatch(SET_CHECKPOINT);
		expect(end).toBe("SentientSystems_EndTurn(0, false)");
		expect(second).toMatch(SET_CHECKPOINT);
		expect(second).not.toBe(first);
		expect(rest).toEqual([end]);
	});

	test("comes before a World Congress vote too", async () => {
		const { game, client } = await startGame();

		answerStash(game, { "SentientSystems_VoteInCongress(0, {})": { ok: true } });
		await runAction({ client, logger: QUIET }, voteInCongress, 0, { votes: [] });

		expect(calls(game)).toEqual([expect.stringMatching(SET_CHECKPOINT), "SentientSystems_VoteInCongress(0, {})"]);
	});

	test("doesn't come before an action that leaves the turn open", async () => {
		const { game, client } = await startGame();

		await runAction({ client, logger: QUIET }, setResearch, 0, { type: "TECH_MINING" });

		expect(calls(game)).toEqual([expect.stringContaining("SentientSystems_SetResearch(0")]);
	});

	test("is logged with the ID before it, when the game had one", async () => {
		const { game, client } = await startGame();
		const logger = new Logger("error");
		const info = vi.spyOn(logger, "info");
		const replies = [{ checkpoint: "b", previous: "a" }, { ok: true }, { checkpoint: "c" }, { ok: true }];

		game.onCommand = (_stateIndex, lua) => lua === "SentientSystems_PrintPiece(1)" ? { output: [JSON.stringify(replies.shift())] } : { output: ["1"] };
		await runAction({ client, logger }, endTurn, 3, {});
		await runAction({ client, logger }, endTurn, 3, {});

		const ids = calls(game).flatMap((call) => SET_CHECKPOINT.exec(call)?.[1] ?? []);

		expect(info.mock.calls).toEqual([
			["checkpoint", `Player 3 reached checkpoint ${ids[0]}`, { player: 3, id: ids[0], previous: "a" }],
			["checkpoint", `Player 3 reached checkpoint ${ids[1]}`, { player: 3, id: ids[1] }],
		]);
	});

	test("warns when it can't be written, and the turn still ends", async () => {
		const { game, client } = await startGame();
		const logger = new Logger("error");
		const warn = vi.spyOn(logger, "warn");

		answerStash(game, { "SentientSystems_EndTurn(3, false)": { ok: true } });

		const answer = game.onCommand;

		game.onCommand = (stateIndex, lua) => lua.includes("SetCheckpoint") ? { luaError: "no property" } : answer(stateIndex, lua);

		expect(await runAction({ client, logger }, endTurn, 3, {})).toEqual({ ok: true });
		expect(warn).toHaveBeenCalledExactlyOnceWith("checkpoint_failed", expect.stringContaining("no property"), expect.objectContaining({ player: 3 }));
	});
});
