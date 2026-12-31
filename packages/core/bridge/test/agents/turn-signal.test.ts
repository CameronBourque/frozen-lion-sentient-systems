// Tests: docs/design/agents/turn-loop/turn-signal.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { MockLanguageModelV4 } from "ai/test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { runPause } from "../../src/agents/pause.js";
import { endTurnOnlyRunner } from "../../src/agents/runners/end-turn-only-runner.js";
import { modelClientRunner } from "../../src/agents/runners/model-client-runner.js";
import type { AgentRunner, TurnEnd } from "../../src/agents/runners/shared.js";
import { noSpend } from "../../src/agents/spend.js";
import { type SignalContext, turnSignal } from "../../src/agents/turn-signal.js";
import { DEFAULT_LIMITS } from "../../src/config.js";
import type { GameClient } from "../../src/game/client.js";
import { NO_MODEL } from "../no-model.js";
import type { CoreEvent } from "../../src/events.js";
import { Logger } from "../../src/log.js";
import { answerStash } from "../mcp/tools.js";
import { playerMetrics } from "../metrics/player-metrics.js";
import { type StreamResult, reply, replying, scripted, waitingForAbort } from "../model/mock-model.js";
import { MINIMAL_STATE } from "../state/minimal-state.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";
import { memoryAt } from "../memory/memory-at.js";

const TURN_3: CoreEvent = { type: "turn", playerId: 3, turn: 1, again: 0 };

let game: FakeGame;
let client: GameClient;
let root: string;
let logger: Logger;

beforeEach(async () => {
	({ game, client } = await startGame());
	root = fs.mkdtempSync(path.join(os.tmpdir(), "signal-"));
	logger = new Logger("error");
	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_EndTurn(3, false)": { ok: true },
	});
});

afterEach(() => {
	fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
});

function endTurn(): StreamResult {
	return reply([{ type: "tool-call", toolCallId: "call-1", toolName: "end_turn", input: JSON.stringify({ reason: "Done." }) }]);
}

// Agents with no knowledge files, so each prompt build warns.
function context(model: MockLanguageModelV4, memory = (playerID: number) => path.join(root, `player-${playerID}`)): SignalContext {
	return {
		client,
		logger,
		runner: modelClientRunner({ model, provider: "anthropic", mode: "api-key", effort: "" }),
		model: NO_MODEL,
		journalEntries: 5,
		limits: () => DEFAULT_LIMITS,
		sessionSpend: noSpend(),
		pause: runPause(),
		now: () => new Date("2026-11-26T12:00:00Z"),
		knowledge: new Map(),
		memory: memoryAt(memory),
	};
}

function sent(): string[] {
	return game.commands.map(({ lua }) => lua);
}

test("a turn signal plays that player's turn, with tools that act for it", async () => {
	const info = vi.spyOn(logger, "info");

	await turnSignal(context(scripted([endTurn()]))).onEvent(TURN_3);

	expect(sent().some((lua) => lua.includes("SentientSystems_EndTurn(3, false)"))).toBe(true);
	expect(info).toHaveBeenCalledWith("turn_ended", "Player 3 ended turn 1", { player: 3, turn: 1 });
});

// The game names player 3, or its core mod is too old to.
function answerName(name?: string): void {
	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_EndTurn(3, false)": { ok: true },
		...(name === undefined ? {} : { "SentientSystems_GetGame(3)": { turn: 1, player: 3, name } }),
	});
}

test("each turn reads the agent's name again, for its action records", async () => {
	const decision = vi.spyOn(logger, "decision");
	const { onEvent: onTurn } = turnSignal(context(scripted([endTurn(), endTurn()])));

	answerName("Dido");
	await onTurn(TURN_3);
	answerName("Ada");
	await onTurn({ ...TURN_3, again: 1 });

	const names = decision.mock.calls.filter(([event]) => event === "action").map(([, , fields]) => fields?.playerName);

	expect(names).toEqual(["Dido", "Ada"]);
});

test("a name that can't be read warns, and the turn goes on with the last one", async () => {
	const decision = vi.spyOn(logger, "decision");
	const warn = vi.spyOn(logger, "warn");
	const { onEvent: onTurn } = turnSignal(context(scripted([endTurn(), endTurn()])));

	answerName("Dido");
	await onTurn(TURN_3);
	answerName();
	await onTurn({ ...TURN_3, again: 1 });

	expect(warn).toHaveBeenCalledWith("name_unread", expect.stringContaining("Player 3's name couldn't be read: "), expect.objectContaining({ player: 3 }));
	expect(decision).toHaveBeenLastCalledWith("action", "end_turn: Done.", expect.objectContaining({ player: 3, playerName: "Dido" }));
});

test("other events start no turn", async () => {
	const model = scripted([]);

	await turnSignal(context(model)).onEvent({ type: "load_ready" });

	expect(model.doStreamCalls).toEqual([]);
	expect(sent()).toEqual([]);
});

// As after a congress vote: the next turn starts before the end returns.
test("a turn signal while the player's turn is still running waits, and plays once that turn ends", async () => {
	const info = vi.spyOn(logger, "info");
	let next: Promise<void> | undefined;
	const model = replying(() => {
		if (next === undefined) {
			answerStash(game, {
				"SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn: 2 },
				"SentientSystems_EndTurn(3, false)": { ok: true },
			});
			next = onTurn({ ...TURN_3, turn: 2 });
		}

		return endTurn();
	});
	const { onEvent: onTurn } = turnSignal(context(model));

	await onTurn(TURN_3);
	await next;

	expect(info).toHaveBeenCalledWith("turn_waiting", "Player 3's turn 2 waits for the turn in progress to end", { player: 3, turn: 2 });
	expect(info).toHaveBeenCalledWith("turn_ended", "Player 3 ended turn 1", { player: 3, turn: 1 });
	expect(info).toHaveBeenCalledWith("turn_ended", "Player 3 ended turn 2", { player: 3, turn: 2 });
	expect(model.doStreamCalls).toHaveLength(2);
});

test("each agent is built once, and later turns reuse it", async () => {
	const warn = vi.spyOn(logger, "warn");
	const model = scripted([endTurn(), endTurn()]);
	const { onEvent: onTurn } = turnSignal(context(model));

	await onTurn(TURN_3);
	answerStash(game, {
		"SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn: 2 },
		"SentientSystems_EndTurn(3, false)": { ok: true },
	});
	await onTurn(TURN_3);

	expect(model.doStreamCalls).toHaveLength(2);
	// The personality and the sweat level each warn, once.
	expect(warn.mock.calls.filter(([event]) => event === "prompt_warning")).toHaveLength(2);
});

test("a second signal on a turn already ended plays nothing, and an again signal plays it", async () => {
	const info = vi.spyOn(logger, "info");
	const model = scripted([endTurn(), endTurn()]);
	const { onEvent: onTurn } = turnSignal(context(model));

	await onTurn(TURN_3);
	info.mockClear();
	await onTurn(TURN_3);

	expect(model.doStreamCalls).toHaveLength(1);
	expect(info).not.toHaveBeenCalledWith("turn_ended", expect.anything(), expect.anything());

	await onTurn({ ...TURN_3, again: 1 });

	expect(model.doStreamCalls).toHaveLength(2);
});

// As a World Congress session does, on a connection that then dropped.
test("a resync plays a turn that started again while its signal was lost, each time it did", async () => {
	const model = scripted([endTurn(), endTurn(), endTurn()]);
	const { onEvent: onTurn } = turnSignal(context(model));

	await onTurn(TURN_3);
	await onTurn({ ...TURN_3, again: 1 });
	await onTurn({ ...TURN_3, again: 1 });

	expect(model.doStreamCalls).toHaveLength(2);

	await onTurn({ ...TURN_3, again: 2 });

	expect(model.doStreamCalls).toHaveLength(3);
});

test("a resync while a turn that started again is played plays nothing more once it ends", async () => {
	const info = vi.spyOn(logger, "info");
	let resync: Promise<void> | undefined;
	const model = replying(() => {
		if (model.doStreamCalls.length === 2) {
			resync = onTurn({ ...TURN_3, again: 1 });
		}

		return endTurn();
	});
	const { onEvent: onTurn } = turnSignal(context(model));

	await onTurn(TURN_3);
	await onTurn({ ...TURN_3, again: 1 });
	await resync;

	expect(model.doStreamCalls).toHaveLength(2);
	expect(info).toHaveBeenCalledWith("turn_skipped", "Player 3 already ended turn 1", { player: 3, turn: 1 });
});

test("a game load cancels the running turn, and the next signal plays the loaded game's turn", async () => {
	const info = vi.spyOn(logger, "info");
	const { model, started } = waitingForAbort([endTurn()]);
	const { onEvent: onTurn } = turnSignal(context(model));
	const cancelled = onTurn(TURN_3);

	await started;
	await onTurn({ type: "game_ready", turn: 1 });
	await Promise.all([cancelled, onTurn(TURN_3)]);

	expect(info).toHaveBeenCalledWith("turn_cancelled", expect.anything(), { player: 3 });
	expect(info).toHaveBeenCalledWith("turn_ended", "Player 3 ended turn 1", { player: 3, turn: 1 });
	expect(model.doStreamCalls).toHaveLength(2);
});

test("an exit to the main menu cancels the running turn", async () => {
	const info = vi.spyOn(logger, "info");
	const { model, started } = waitingForAbort([endTurn()]);
	const { onEvent } = turnSignal(context(model));
	const cancelled = onEvent(TURN_3);

	await started;
	await onEvent({ type: "game_exit", turn: 1 });
	await cancelled;

	expect(info).toHaveBeenCalledWith("turn_cancelled", "Player 3's turn was cancelled, because the player exited to the main menu", { player: 3 });
	expect(sent().some((lua) => lua.includes("SentientSystems_EndTurn"))).toBe(false);
});

test("after a game load, the agent plays a turn it already ended", async () => {
	const model = scripted([endTurn(), endTurn()]);
	const { onEvent: onTurn } = turnSignal(context(model));

	await onTurn(TURN_3);
	await onTurn({ type: "game_ready", turn: 1 });
	await onTurn(TURN_3);

	expect(model.doStreamCalls).toHaveLength(2);
});

test("two signals after a cancelled turn play the loaded turn once, as the waiting one finds it ended", async () => {
	const info = vi.spyOn(logger, "info");
	const { model, started } = waitingForAbort([endTurn()]);
	const { onEvent: onTurn } = turnSignal(context(model));
	const cancelled = onTurn(TURN_3);

	await started;
	await onTurn({ type: "game_ready", turn: 1 });
	await Promise.all([cancelled, onTurn(TURN_3), onTurn(TURN_3)]);

	expect(model.doStreamCalls).toHaveLength(2);
	expect(info).toHaveBeenCalledWith("turn_waiting", expect.anything(), { player: 3, turn: 1 });
	expect(info).toHaveBeenCalledWith("turn_skipped", "Player 3 already ended turn 1", { player: 3, turn: 1 });
});

test("a stop cancels a model call that never answers, sends no end turn, and settles once the turn ends", async () => {
	const info = vi.spyOn(logger, "info");
	const { model, started } = waitingForAbort([endTurn()]);
	const { onEvent, stop } = turnSignal(context(model));
	const turn = onEvent(TURN_3);

	await started;
	await stop();

	expect(info).toHaveBeenCalledWith("turn_cancelled", "Player 3's turn was cancelled, because the bridge is stopping", { player: 3 });
	expect(sent().some((lua) => lua.includes("SentientSystems_EndTurn"))).toBe(false);

	await turn;
});

test("a turn at the session's spending limit asks the bridge to stop, and counts as no ended turn", async () => {
	const reasons: string[] = [];
	const counts: number[] = [];
	const limits = { ...DEFAULT_LIMITS, tokensPerSession: 1 };
	const { onEvent } = turnSignal({ ...context(scripted([endTurn()])), limits: () => limits, onStopRun: (reason) => reasons.push(reason), onTurnEnded: (ended) => counts.push(ended) });

	await onEvent(TURN_3);

	expect(reasons).toEqual(["The session reached its token limit of 1"]);
	expect(counts).toEqual([]);
});

test("no turn starts after a stop, even one waiting on a cancelled turn", async () => {
	const { model, started } = waitingForAbort([endTurn()]);
	const { onEvent, stop } = turnSignal(context(model));
	const cancelled = onEvent(TURN_3);

	await started;
	await onEvent({ type: "game_ready", turn: 1 });

	const waiting = onEvent(TURN_3);

	await stop();
	await Promise.all([cancelled, waiting, onEvent(TURN_3)]);

	expect(model.doStreamCalls).toHaveLength(1);
	expect(sent().some((lua) => lua.includes("SentientSystems_EndTurn"))).toBe(false);
});

test("each ended turn reports the count of turns ended so far, and a skipped turn reports nothing", async () => {
	const counts: number[] = [];
	const model = scripted([endTurn(), endTurn()]);
	const { onEvent } = turnSignal({ ...context(model), onTurnEnded: (ended) => counts.push(ended) });

	await onEvent(TURN_3);
	// The agent already ended turn 1.
	await onEvent(TURN_3);

	expect(counts).toEqual([1]);

	answerStash(game, {
		"SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn: 2 },
		"SentientSystems_EndTurn(3, false)": { ok: true },
	});
	await onEvent(TURN_3);

	expect(counts).toEqual([1, 2]);
});

test("a turn that stops logs no end, and asks the bridge to stop, since no signal would play it again", async () => {
	const info = vi.spyOn(logger, "info");
	const reasons: string[] = [];

	answerStash(game, { "SentientSystems_GetState(3)": {} });
	await turnSignal({ ...context(scripted([])), onStopRun: (reason) => reasons.push(reason) }).onEvent(TURN_3);

	expect(info).not.toHaveBeenCalledWith("turn_ended", expect.anything(), expect.anything());
	expect(reasons).toEqual([expect.stringContaining("The state couldn't be read")]);
});

test("a skipped turn and a cancelled one don't stop the bridge", async () => {
	const reasons: string[] = [];
	const { model, started } = waitingForAbort([endTurn()]);
	const { onEvent } = turnSignal({ ...context(model), onStopRun: (reason) => reasons.push(reason) });
	const cancelled = onEvent(TURN_3);

	await started;
	await onEvent({ type: "game_ready", turn: 1 });
	await cancelled;
	await onEvent(SESSION_3);

	expect(reasons).toEqual([]);
});

test("a turn that throws warns and asks the bridge to stop, and a later signal tries again", async () => {
	const warn = vi.spyOn(logger, "warn");
	const reasons: string[] = [];
	let calls = 0;

	const memory = (playerID: number): string => {
		calls += 1;

		if (calls === 1) {
			throw new Error("No memory folder");
		}

		return path.join(root, `player-${playerID}`);
	};

	const model = scripted([endTurn()]);
	const { onEvent: onTurn } = turnSignal({ ...context(model, memory), onStopRun: (reason) => reasons.push(reason) });

	await onTurn(TURN_3);

	expect(warn).toHaveBeenCalledWith("turn_failed", "Player 3's turn failed: Error: No memory folder", { player: 3, reason: "Error: No memory folder" });
	expect(reasons).toEqual(["Error: No memory folder"]);

	await onTurn(TURN_3);

	expect(model.doStreamCalls).toHaveLength(1);
});

test("a stop after a turn writes the final metrics for the game's current turn", async () => {
	const signal = turnSignal(context(scripted([endTurn()])));

	await signal.onEvent(TURN_3);
	await signal.stop();

	expect(sent().at(-1)).toBe("SentientSystems_Stash(SentientSystems_GetGame())");
});

test("a stop with no turn since the last game load writes no final metrics", async () => {
	const signal = turnSignal(context(scripted([endTurn()])));

	await signal.stop();

	const loaded = turnSignal(context(scripted([endTurn()])));

	await loaded.onEvent(TURN_3);
	await loaded.onEvent({ type: "game_ready", turn: 1 });
	await loaded.stop();

	expect(sent()).not.toContain("SentientSystems_Stash(SentientSystems_GetGame())");
});

// The turn and the player of each start line, in the file's order.
function startLines(): string[] {
	logger.closeFile();

	const lines = fs.readFileSync(path.join(root, "game.metrics.jsonl"), "utf8").trimEnd().split("\n").map((line) => JSON.parse(line) as { point: string; turn: number; player: number });

	return lines.filter(({ point }) => point === "start").map(({ turn, player }) => `turn ${turn}, player ${player}`);
}

// Players 3 and 4 are agents, and player 5 is not.
function onGameTurn(turn: number): void {
	answerStash(game, {
		"SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn },
		"SentientSystems_GetState(4)": { ...MINIMAL_STATE, turn },
		"SentientSystems_EndTurn(3, false)": { ok: true },
		"SentientSystems_EndTurn(4, false)": { ok: true },
		"SentientSystems_GetMetrics()": { players: [playerMetrics(3, 40), playerMetrics(4, 20), playerMetrics(5, 30)] },
	});
}

const turnOf = (playerId: number, turn: number): CoreEvent => ({ type: "turn", playerId, turn, again: 0 });

const linesOf = (turn: number): string[] => [3, 4, 5].map((player) => `turn ${turn}, player ${player}`);

test("two agents that start a game turn at once write one start line for each player", async () => {
	const signal = turnSignal(context(scripted([1, 2, 3, 4].map(endTurn))));

	logger.openFile(path.join(root, "game.log"));

	for (const turn of [1, 2]) {
		onGameTurn(turn);
		await Promise.all([signal.onEvent(turnOf(3, turn)), signal.onEvent(turnOf(4, turn))]);
	}

	expect(startLines()).toEqual([...linesOf(1), ...linesOf(2)]);
});

test("an agent that starts a game turn after the other ended it writes no start lines", async () => {
	const signal = turnSignal(context(scripted([1, 2].map(endTurn))));

	logger.openFile(path.join(root, "game.log"));
	onGameTurn(1);
	await signal.onEvent(turnOf(3, 1));
	await signal.onEvent(turnOf(4, 1));

	expect(startLines()).toEqual(linesOf(1));
});

test("a load writes the start lines of its turn again, and of the turns after it", async () => {
	const signal = turnSignal(context(scripted([1, 2, 3, 4, 5, 6, 7, 8].map(endTurn))));

	const play = async (turn: number): Promise<void> => {
		onGameTurn(turn);
		await Promise.all([signal.onEvent(turnOf(3, turn)), signal.onEvent(turnOf(4, turn))]);
	};

	logger.openFile(path.join(root, "game.log"));
	await play(1);
	await play(2);
	await signal.onEvent({ type: "game_ready", turn: 1 });
	await play(1);
	await play(2);

	expect(startLines()).toEqual([...linesOf(1), ...linesOf(2), ...linesOf(1), ...linesOf(2)]);
});

test("a load onto a turn with no start lines writes them", async () => {
	const signal = turnSignal(context(scripted([1, 2].map(endTurn))));

	logger.openFile(path.join(root, "game.log"));
	onGameTurn(5);
	await signal.onEvent(turnOf(3, 5));
	await signal.onEvent({ type: "game_ready", turn: 3 });
	onGameTurn(3);
	await signal.onEvent(turnOf(3, 3));

	expect(startLines()).toEqual([...linesOf(5), ...linesOf(3)]);
});

const GAME_OVER: CoreEvent = { type: "game_over", turn: 91, victory: "VICTORY_CULTURE", winners: [3] };

// The final metrics and replay data go next to the log file.
function finalMetricsFile(): string {
	logger.openFile(path.join(root, "game.log"));
	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_EndTurn(3, false)": { ok: true },
		"SentientSystems_GetMetrics()": { players: [playerMetrics(3, 40), playerMetrics(4, 20)] },
		"SentientSystems_GetReplayData()": { firstTurn: 1, lastTurn: 91, dataSets: [] },
		"SentientSystems_GetGame()": { turn: 91, player: 3 },
	});

	return path.join(root, "game.metrics.jsonl");
}

// The ending on each final line, or undefined where it has none.
function finalEndings(file: string): unknown[] {
	logger.closeFile();

	const lines = fs.readFileSync(file, "utf8").trimEnd().split("\n").map((line) => JSON.parse(line) as { point: string; ending?: unknown });

	return lines.filter(({ point }) => point === "final").map(({ ending }) => ending);
}

test("a game over asks the bridge to stop, and the stop writes who won and how on the final lines, and the replay data", async () => {
	const file = finalMetricsFile();
	const reasons: string[] = [];
	const signal = turnSignal({ ...context(scripted([endTurn()])), onGameOver: (reason) => reasons.push(reason) });

	await signal.onEvent(TURN_3);
	await signal.onEvent(GAME_OVER);
	await signal.stop();

	expect(reasons).toEqual(["The game ended with VICTORY_CULTURE"]);
	expect(finalEndings(file)).toEqual([{ victory: "VICTORY_CULTURE", won: true }, { victory: "VICTORY_CULTURE", won: false }]);
	expect(JSON.parse(fs.readFileSync(path.join(root, "game.replay.json"), "utf8"))).toEqual({ firstTurn: 1, lastTurn: 91, dataSets: [] });
});

test("the final lines of a win have the checkpoint ID that the win used", async () => {
	const file = finalMetricsFile();
	const signal = turnSignal(context(scripted([endTurn()])));

	await signal.onEvent(TURN_3);
	await signal.onEvent({ ...GAME_OVER, used: { checkpoint: "won", next: "next" } });
	await signal.stop();
	logger.closeFile();

	const lines = fs.readFileSync(file, "utf8").trimEnd().split("\n").map((line) => JSON.parse(line) as { point: string; checkpoint?: string });

	expect(lines.filter(({ point }) => point === "final").map(({ checkpoint }) => checkpoint)).toEqual(["won", "won"]);
});

test("a game load forgets how the last game ended", async () => {
	const file = finalMetricsFile();
	const signal = turnSignal(context(scripted([endTurn(), endTurn()])));

	await signal.onEvent(TURN_3);
	await signal.onEvent(GAME_OVER);
	await signal.onEvent({ type: "game_ready", turn: 1 });
	await signal.onEvent(TURN_3);
	await signal.stop();

	expect(finalEndings(file)).toEqual([undefined, undefined]);
});

// Player 5 is an agent too, but has played no turn in this run.
test("the bridge stops once no agent is left, and not on the defeat of the only one that has played", async () => {
	const reasons: string[] = [];
	const signal = turnSignal({ ...context(scripted([endTurn()])), onGameOver: (reason) => reasons.push(reason) });

	await signal.onEvent(TURN_3);
	await signal.onEvent({ type: "agent_defeated", playerId: 3, turn: 2, defeat: "DEFEAT_DEFAULT" });

	expect(reasons).toEqual([]);

	await signal.onEvent({ type: "agent_defeated", playerId: 5, turn: 2, defeat: "DEFEAT_DEFAULT" });
	await signal.onEvent({ type: "no_agents_left", turn: 2 });

	expect(reasons).toEqual(["Every agent was defeated"]);
});

const SESSION_3: CoreEvent = { type: "session", playerId: 3 };
const ANSWER = "SentientSystems_RespondToSession(3, 4, \"CHOICE_POSITIVE\")";

function answer(): StreamResult {
	return reply([{ type: "tool-call", toolCallId: "call-1", toolName: "respond_to_session", input: JSON.stringify({ reason: "Yes.", player: 4, option: "CHOICE_POSITIVE" }) }]);
}

// Player 4's leader screens wait on player 3, one fewer after each answer.
function waitingScreens(count: number): void {
	let left = count;

	answerStash(game, {
		get "SentientSystems_GetState(3)"() {
			return { ...MINIMAL_STATE, sessions: Array.from({ length: left }, () => ({ from: 4, statement: "DIPLOMATIC_DELEGATION" })) };
		},
		get [ANSWER]() {
			left -= 1;

			return { ok: true };
		},
		"SentientSystems_EndTurn(3, false)": { ok: true },
	});
}

test("a session signal plays an answer turn, which ends once no screen waits, with no end turn and no ended turn", async () => {
	const info = vi.spyOn(logger, "info");
	const counts: number[] = [];
	const model = scripted([answer()]);

	waitingScreens(1);
	await turnSignal({ ...context(model), onTurnEnded: (ended) => counts.push(ended) }).onEvent(SESSION_3);

	expect(JSON.stringify(model.doStreamCalls[0].prompt)).toContain("It isn't your turn");
	expect(sent().some((lua) => lua.includes("SentientSystems_EndTurn"))).toBe(false);
	expect(info).toHaveBeenCalledWith("sessions_answered", "Player 3 answered every leader screen waiting on turn 1", { player: 3, turn: 1 });
	expect(info).not.toHaveBeenCalledWith("turn_ended", expect.anything(), expect.anything());
	expect(counts).toEqual([]);
});

test("an answer turn goes on while another screen still waits", async () => {
	const model = scripted([answer(), answer()]);

	waitingScreens(2);
	await turnSignal(context(model)).onEvent(SESSION_3);

	expect(sent().filter((lua) => lua.includes(ANSWER))).toHaveLength(2);
	expect(model.doStreamCalls).toHaveLength(2);
});

test("a session signal with no screen waiting plays nothing", async () => {
	const info = vi.spyOn(logger, "info");
	const model = scripted([]);

	await turnSignal(context(model)).onEvent(SESSION_3);

	expect(info).toHaveBeenCalledWith("answer_skipped", "No leader screen waits on player 3", { player: 3 });
	expect(model.doStreamCalls).toEqual([]);
});

// A session opens at the agent's switch, as its end turn returns.
test("a session signal while the player's turn is still running plays once that turn ends", async () => {
	const info = vi.spyOn(logger, "info");
	const model = scripted([endTurn(), answer()]);
	const { onEvent } = turnSignal(context(model));

	waitingScreens(1);
	await Promise.all([onEvent(TURN_3), onEvent(SESSION_3), onEvent(SESSION_3)]);

	expect(info).toHaveBeenCalledWith("session_waiting", "Player 3's leader screen waits for the turn in progress to end", { player: 3 });
	expect(info).toHaveBeenCalledWith("turn_ended", "Player 3 ended turn 1", { player: 3, turn: 1 });
	expect(info).toHaveBeenCalledWith("sessions_answered", expect.anything(), expect.anything());
	expect(model.doStreamCalls).toHaveLength(2);
});

// The mod opens the next request as soon as the last one closes.
test("a session signal as an answer turn ends plays another one", async () => {
	const info = vi.spyOn(logger, "info");
	const model = scripted([answer(), answer()]);
	const signal = turnSignal(context(model));
	let next: Promise<void> | undefined;

	waitingScreens(1);
	info.mockImplementation((event) => {
		if (event === "sessions_answered" && next === undefined) {
			waitingScreens(1);
			next = signal.onEvent(SESSION_3);
		}
	});
	await signal.onEvent(SESSION_3);

	expect(model.doStreamCalls).toHaveLength(2);
	expect(info.mock.calls.filter(([event]) => event === "sessions_answered")).toHaveLength(2);
});

test("a session and a turn that both wait play in the order they came", async () => {
	const info = vi.spyOn(logger, "info");
	const { onEvent } = turnSignal(context(scripted([endTurn(), answer(), endTurn()])));

	waitingScreens(1);
	await Promise.all([onEvent(TURN_3), onEvent(SESSION_3), onEvent({ ...TURN_3, again: 1 })]);

	const played = info.mock.calls.map(([event]) => event).filter((event) => event === "turn_ended" || event === "sessions_answered");

	expect(played).toEqual(["turn_ended", "sessions_answered", "turn_ended"]);
});

const CLOSE = "SentientSystems_CloseSessions(3)";

function closes(): number {
	return sent().filter((lua) => lua.includes(CLOSE)).length;
}

// One screen waits on player 3, and the game gives this answer to a close.
function closeAnswers(answered: unknown): void {
	answerStash(game, {
		"SentientSystems_GetState(3)": { ...MINIMAL_STATE, sessions: [{ from: 4, statement: "DIPLOMATIC_DELEGATION" }] },
		"SentientSystems_EndTurn(3, false)": { ok: true },
		[CLOSE]: answered,
	});
}

test("an answer turn at a limit closes the screens with no answer, and the run goes on", async () => {
	const warn = vi.spyOn(logger, "warn");
	const reasons: string[] = [];
	const limits = { ...DEFAULT_LIMITS, retriesPerAction: 0 };

	closeAnswers({ ok: true, closed: [4] });
	await turnSignal({ ...context(scripted([reply([{ type: "text", text: "Hmm." }])])), limits: () => limits, onStopRun: (reason) => reasons.push(reason) }).onEvent(SESSION_3);

	expect(warn).toHaveBeenCalledWith("sessions_closed", expect.stringContaining("Player 3 left the leader screens of player 4 with no answer: It reached the retries per action limit"), expect.objectContaining({ player: 3, from: [4] }));
	expect(reasons).toEqual([]);
	expect(sent().some((lua) => lua.includes("SentientSystems_EndTurn"))).toBe(false);
});

test("an answer turn at a limit stops the run when the screens can't be closed", async () => {
	const warn = vi.spyOn(logger, "warn");
	const reasons: string[] = [];
	const limits = { ...DEFAULT_LIMITS, retriesPerAction: 0 };

	closeAnswers({ ok: false, reason: "No player 3." });
	await turnSignal({ ...context(scripted([reply([{ type: "text", text: "Hmm." }])])), limits: () => limits, onStopRun: (reason) => reasons.push(reason) }).onEvent(SESSION_3);

	expect(warn).toHaveBeenCalledWith("sessions_not_closed", "Player 3's leader screens couldn't be closed: No player 3.", { player: 3, reason: "No player 3." });
	expect(warn).toHaveBeenCalledWith("turn_stopped", expect.stringContaining("retries per action limit"), expect.objectContaining({ player: 3, limit: "retriesPerAction" }));
	expect(reasons).toEqual([expect.stringContaining("its leader screens couldn't be closed: No player 3.")]);
});

test("a run with no model closes the screens, and goes on", async () => {
	const warn = vi.spyOn(logger, "warn");
	const reasons: string[] = [];

	closeAnswers({ ok: true, closed: [4, 5] });
	await turnSignal({ ...context(scripted([])), runner: endTurnOnlyRunner(), onStopRun: (reason) => reasons.push(reason) }).onEvent(SESSION_3);

	expect(warn).toHaveBeenCalledWith("sessions_closed", "Player 3 left the leader screens of players 4 and 5 with no answer: The run has no model to answer with", expect.anything());
	expect(reasons).toEqual([]);
});

test("a stop during an answer turn closes the screens with no answer", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { model, started } = waitingForAbort([]);
	const signal = turnSignal(context(model));

	closeAnswers({ ok: true, closed: [4] });

	const turn = signal.onEvent(SESSION_3);

	await started;
	await signal.stop();
	await turn;

	expect(warn).toHaveBeenCalledWith("sessions_closed", "Player 3 left the leader screens of player 4 with no answer: The run stopped", expect.anything());
});

test("a stop closes the screens whose signal still waits", async () => {
	const { model, started } = waitingForAbort([]);
	const signal = turnSignal(context(model));

	closeAnswers({ ok: true, closed: [4] });

	const turn = signal.onEvent(TURN_3);

	await started;
	await signal.onEvent(SESSION_3);
	await signal.stop();
	await turn;

	expect(closes()).toBe(1);
	expect(model.doStreamCalls).toHaveLength(1);
});

test("a stop closes nothing with no session signal, or with one from before a load or an exit", async () => {
	const signal = turnSignal(context(scripted([endTurn()])));
	const loaded: CoreEvent[] = [{ type: "game_ready", turn: 1 }, { type: "game_exit", turn: 1 }];

	await signal.onEvent(TURN_3);
	await signal.stop();

	for (const event of loaded) {
		const other = turnSignal(context(scripted([])));

		await other.onEvent(SESSION_3);
		await other.onEvent(event);
		await other.stop();
	}

	expect(closes()).toBe(0);
});

const DEFEAT_3: CoreEvent = { type: "agent_defeated", playerId: 3, turn: 1, defeat: "DEFEAT_DEFAULT" };

function endTurnsSent(): string[] {
	return sent().filter((lua) => lua.includes("SentientSystems_EndTurn"));
}

test("a defeat cancels that agent's model call and drops what waits for it, and the run goes on for another agent", async () => {
	const info = vi.spyOn(logger, "info");
	const stops: string[] = [];
	const { model, started } = waitingForAbort([endTurn()]);
	const report = (reason: string): number => stops.push(reason);
	const signal = turnSignal({ ...context(model), onStopRun: report, onGameOver: report });

	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_GetState(5)": MINIMAL_STATE,
		"SentientSystems_EndTurn(5, false)": { ok: true },
		[CLOSE]: { ok: true, closed: [] },
	});

	const turn = signal.onEvent(TURN_3);

	await started;
	await signal.onEvent({ ...TURN_3, turn: 2 });
	await signal.onEvent(DEFEAT_3);
	await turn;

	expect(info).toHaveBeenCalledWith("turn_cancelled", "Player 3's turn was cancelled, because the agent was defeated", { player: 3 });
	expect(model.doStreamCalls).toHaveLength(1);
	expect(endTurnsSent()).toEqual([]);

	await signal.onEvent({ ...TURN_3, playerId: 5 });

	expect(endTurnsSent()).toEqual([expect.stringContaining("SentientSystems_EndTurn(5, false)")]);
	expect(stops).toEqual([]);
});

test("a defeat closes the screens that wait on the agent, once", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { model, started } = waitingForAbort([]);
	const signal = turnSignal(context(model));

	closeAnswers({ ok: true, closed: [4] });

	const turn = signal.onEvent(SESSION_3);

	await started;
	await signal.onEvent(DEFEAT_3);
	await turn;
	await signal.stop();

	expect(warn).toHaveBeenCalledWith("sessions_closed", "Player 3 left the leader screens of player 4 with no answer: The agent was defeated", expect.anything());
	expect(closes()).toBe(1);
});

test("a stop right after a defeat closes the agent's screens itself, once", async () => {
	const { model, started } = waitingForAbort([]);
	const signal = turnSignal(context(model));

	closeAnswers({ ok: true, closed: [4] });

	const turn = signal.onEvent(TURN_3);

	await started;
	await Promise.all([signal.onEvent(DEFEAT_3), signal.stop(), turn]);

	expect(closes()).toBe(1);
});

// The defeat comes while the runner works, and the turn ends as given.
function defeatedRun(end: () => TurnEnd): { played: Promise<void>; reasons: string[] } {
	const reasons: string[] = [];
	const runner: AgentRunner = {
		runTurn: () => {
			void signal.onEvent(DEFEAT_3);

			return Promise.resolve().then(end);
		},
	};
	const signal = turnSignal({ ...context(scripted([])), runner, onStopRun: (reason) => reasons.push(reason) });

	return { played: signal.onEvent(TURN_3), reasons };
}

test.each<{ name: string; end: TurnEnd }>([
	{ name: "a failure", end: { failed: "The forced end turn failed", stopRun: false } },
	{ name: "a limit", end: { limit: "retriesPerAction" } },
])("$name in a defeated agent's turn sends no end turn, and doesn't stop the run", async ({ end }) => {
	const { played, reasons } = defeatedRun(() => end);

	await played;

	expect(reasons).toEqual([]);
	expect(endTurnsSent()).toEqual([]);
});

test("a defeated agent's turn that throws doesn't stop the run", async () => {
	const { played, reasons } = defeatedRun(() => {
		throw new Error("No tools");
	});

	await played;

	expect(reasons).toEqual([]);
});

test("a plan's usage limit still stops the run in a defeated agent's turn", async () => {
	const { played, reasons } = defeatedRun(() => ({ failed: "The plan's limit is reached", stopRun: true }));

	await played;

	expect(reasons).toEqual(["The plan's limit is reached"]);
});

test("a forced end turn that fails because the agent was just defeated doesn't stop the run", async () => {
	const reasons: string[] = [];
	const runner: AgentRunner = { runTurn: () => Promise.resolve({ limit: "actionsPerTurn" }) };
	const signal = turnSignal({ ...context(scripted([])), runner, onStopRun: (reason) => reasons.push(reason) });

	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		get "SentientSystems_EndTurn(3, true)"() {
			void signal.onEvent(DEFEAT_3);

			return { ok: false, reason: "Player 3 is defeated." };
		},
	});
	await signal.onEvent(TURN_3);

	expect(endTurnsSent()).toHaveLength(1);
	expect(reasons).toEqual([]);
});

test("a defeated agent plays again after a load of a save from before its defeat", async () => {
	const model = scripted([endTurn()]);
	const signal = turnSignal(context(model));

	await signal.onEvent(DEFEAT_3);
	await signal.onEvent({ type: "game_ready", turn: 1 });
	await signal.onEvent(TURN_3);

	expect(model.doStreamCalls).toHaveLength(1);
});

test("a turn signal during an answer turn waits for it, then plays the turn", async () => {
	const info = vi.spyOn(logger, "info");
	const model = scripted([answer(), endTurn()]);
	const { onEvent } = turnSignal(context(model));

	waitingScreens(1);
	await Promise.all([onEvent(SESSION_3), onEvent(TURN_3)]);

	expect(info).toHaveBeenCalledWith("sessions_answered", expect.anything(), expect.anything());
	expect(info).toHaveBeenCalledWith("turn_ended", "Player 3 ended turn 1", { player: 3, turn: 1 });
	expect(info).not.toHaveBeenCalledWith("turn_skipped", expect.anything(), expect.anything());
});

test("a stop after an exit to the main menu writes no final metrics", async () => {
	const signal = turnSignal(context(scripted([endTurn()])));

	await signal.onEvent(TURN_3);
	await signal.onEvent({ type: "game_exit", turn: 1 });
	await signal.stop();

	expect(sent()).not.toContain("SentientSystems_Stash(SentientSystems_GetGame())");
});

test("a turn signal in a pause starts the turn once the run resumes", async () => {
	const pause = runPause();
	const model = scripted([endTurn()]);

	pause.pause();

	const turn = turnSignal({ ...context(model), pause }).onEvent(TURN_3);

	await new Promise((resolve) => setTimeout(resolve, 20));
	expect(sent().some((lua) => lua.includes("SentientSystems_GetState"))).toBe(false);

	pause.resume();
	await turn;

	expect(sent().some((lua) => lua.includes("SentientSystems_EndTurn(3, false)"))).toBe(true);
});

test("a stop in a pause cancels the turn that waits for the resume, before any model call", async () => {
	const pause = runPause();
	const model = scripted([endTurn()]);

	pause.pause();

	const { onEvent, stop } = turnSignal({ ...context(model), pause });
	const turn = onEvent(TURN_3);

	await stop();
	await turn;

	expect(model.doStreamCalls).toHaveLength(0);
	expect(sent().some((lua) => lua.includes("SentientSystems_EndTurn"))).toBe(false);
});
