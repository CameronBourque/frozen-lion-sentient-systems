// Tests for end-turn-only-runner.ts, through playTurn against the fake game.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { runPause } from "../../../src/agents/pause.js";
import { type LoopContext, playTurn } from "../../../src/agents/loop.js";
import { endTurnOnlyRunner } from "../../../src/agents/runners/end-turn-only-runner.js";
import { noSpend } from "../../../src/agents/spend.js";
import { startTurnClock } from "../../../src/agents/turn-clock.js";
import { DEFAULT_LIMITS } from "../../../src/config.js";
import type { GameClient } from "../../../src/game/client.js";
import { NO_MODEL } from "../../no-model.js";
import { Logger } from "../../../src/log.js";
import { answerStash } from "../../mcp/tools.js";
import { playerMetrics } from "../../metrics/player-metrics.js";
import { MINIMAL_STATE } from "../../state/minimal-state.js";
import { type FakeGame, startGame } from "../../tuner/fake-game.js";
import { testAgent } from "../agent.js";

const FORCED_END = "SentientSystems_EndTurn(3, true)";

let game: FakeGame;
let client: GameClient;
let root: string;
let logger: Logger;

beforeEach(async () => {
	({ game, client } = await startGame());
	root = fs.mkdtempSync(path.join(os.tmpdir(), "end-turn-only-"));
	logger = new Logger("error");
});

afterEach(() => {
	logger.closeFile();
	fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
});

function context(): LoopContext {
	return { client, logger, runner: endTurnOnlyRunner(), model: NO_MODEL, journalEntries: 5, limits: () => DEFAULT_LIMITS, sessionSpend: noSpend(), pause: runPause(), metricsTurns: new Set(), now: () => new Date("2026-11-28T12:00:00Z") };
}

function lua(): string[] {
	return game.commands.map(({ lua: text }) => text);
}

test("ends the turn with force and no model, and writes the metrics lines", async () => {
	const players = [playerMetrics(3, 25)];

	logger.openFile(path.join(root, "game.log"));
	answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE, [FORCED_END]: { ok: true }, "SentientSystems_GetMetrics()": { players } });

	expect(await playTurn(await testAgent(client, logger, path.join(root, "player-3")), context())).toEqual({ ended: true });
	expect(lua().filter((text) => text.includes(FORCED_END))).toHaveLength(1);
	expect(fs.readFileSync(path.join(root, "game.metrics.jsonl"), "utf8")).toBe(`${JSON.stringify({ turn: 1, point: "start", time: "2026-11-28T12:00:00.000Z", ...players[0] })}\n`);
});

test("stops the turn when the forced end turn fails", async () => {
	answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE, [FORCED_END]: { ok: false, reason: "A diplomacy session is open." } });

	expect(await playTurn(await testAgent(client, logger, path.join(root, "player-3")), context())).toEqual({
		ended: false,
		reason: expect.stringContaining("The forced end turn failed: ") as unknown,
	});
});

test("sends no end turn after an abort", async () => {
	answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE });

	const clock = startTurnClock(60_000, context().now, runPause());
	const turn = await endTurnOnlyRunner().runTurn({ agent: await testAgent(client, logger, path.join(root, "player-3")), message: "", context: context(), clock }, AbortSignal.abort());

	clock.stop();

	expect(turn).toEqual({ aborted: true });
	expect(lua().some((text) => text.includes("EndTurn"))).toBe(false);
});
