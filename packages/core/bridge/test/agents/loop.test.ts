// Tests for agents/loop.ts: a mock model plays a turn through the bridge's
// MCP server and the fake game.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { APICallError } from "ai";
import type { MockLanguageModelV4 } from "ai/test";
import { type MockInstance, afterEach, beforeEach, expect, test, vi } from "vitest";
import { runPause } from "../../src/agents/pause.js";
import { type Agent, type LoopContext, answerSessions, playTurn } from "../../src/agents/loop.js";
import { modelClientRunner } from "../../src/agents/runners/model-client-runner.js";
import { noSpend } from "../../src/agents/spend.js";
import { DEFAULT_LIMITS, type Limits, type ModelSetting } from "../../src/config.js";
import { NO_MODEL } from "../no-model.js";
import { type Cache, USAGE_LIMIT_CODE } from "../../src/model/client.js";
import { Logger } from "../../src/log.js";
import { LOG_EVENTS, type LogEventFields } from "../../src/log-events.js";
import { addJournalEntry } from "../../src/memory/store.js";
import { type TunerClient, TunerTimeoutError } from "../../src/tuner/client.js";
import { answerStash } from "../mcp/tools.js";
import { playerMetrics } from "../metrics/player-metrics.js";
import { type Content, type StreamResult, reply, scripted, stream, waitingForAbort } from "../model/mock-model.js";
import { MINIMAL_MODEL_STATE, MINIMAL_STATE } from "../state/minimal-state.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";
import { SYSTEM, testAgent } from "./agent.js";

const REASON = "Nothing left to do.";

let game: FakeGame;
let client: TunerClient;
let root: string;
let folder: string;
let logger: Logger;

beforeEach(async () => {
	({ game, client } = await startGame());
	root = fs.mkdtempSync(path.join(os.tmpdir(), "loop-"));
	// startMemory moves the folder aside next to itself, inside root.
	folder = path.join(root, "player-3");
	logger = new Logger("error");
	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_EndTurn(3, false)": { ok: false, reason: "Choose a research." },
		"SentientSystems_EndTurn(3, true)": { ok: true },
	});
});

afterEach(() => {
	fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
});

function agent(first = false): Promise<Agent> {
	return testAgent(client, logger, folder, first);
}

// Cache options that show the key the runner sent.
const CACHE: Cache = (key) => ({ call: { test: { key } } });

function context(model: MockLanguageModelV4, limits: Partial<Limits> = {}, setting: ModelSetting = NO_MODEL): LoopContext {
	const runner = modelClientRunner({ model, provider: "anthropic", mode: "api-key", effort: "", cache: CACHE });

	return { client, logger, runner, model: setting, journalEntries: 5, limits: () => ({ ...DEFAULT_LIMITS, ...limits }), sessionSpend: noSpend(), pause: runPause(), now: () => new Date("2026-11-25T12:00:00Z") };
}

function endTurn(id: string, force: boolean): Content {
	return { type: "tool-call", toolCallId: id, toolName: "end_turn", input: JSON.stringify({ reason: REASON, force }) };
}

// An action that goes through, once the game answers it.
function research(id: string): Content {
	return { type: "tool-call", toolCallId: id, toolName: "set_research", input: JSON.stringify({ reason: REASON, type: "TECH_MINING" }) };
}

function updatePlan(id: string, plan: string): Content {
	return { type: "tool-call", toolCallId: id, toolName: "update_plan", input: JSON.stringify({ plan }) };
}

const THINK: Content = { type: "text", text: "Hmm." };

// Moves the game to turn 2, and keeps the other answers.
function nextTurn(): void {
	answerStash(game, {
		"SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn: 2 },
		"SentientSystems_EndTurn(3, true)": { ok: true },
	});
}

function lua(): string[] {
	return game.commands.map(({ lua: text }) => text);
}

// The forced end turns the turn sent.
function forcedEnds(): string[] {
	return lua().filter((text) => text.includes("SentientSystems_EndTurn(3, true)"));
}

test("sends the system prompt and the turn message, and ends when end_turn goes through", async () => {
	const model = scripted([reply([endTurn("call-1", true)])]);

	expect(await playTurn(await agent(), context(model))).toEqual({ ended: true });

	const [system, turn] = model.doStreamCalls[0].prompt;

	expect(system).toMatchObject({ role: "system", content: SYSTEM });
	expect(model.doStreamCalls[0].providerOptions).toEqual({ test: { key: "player-3" } });
	expect(turn).toMatchObject({ role: "user", content: [{ type: "text", text: expect.stringContaining("# Turn 1") as unknown }] });
	expect(lua().some((text) => text.includes("SentientSystems_EndTurn(3, true)"))).toBe(true);
});

test("a turn writes the start metrics lines for its turn next to the log file, before the model plays", async () => {
	const players = [playerMetrics(0, 48), playerMetrics(3, 25)];
	const model = scripted([]);

	model.doStream = () => Promise.reject(new APICallError({ message: "Bad key", url: "https://api.example.com", requestBodyValues: {}, statusCode: 401 }));
	logger.openFile(path.join(root, "game.log"));
	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_GetMetrics()": { players },
	});

	await playTurn(await agent(), context(model));
	logger.closeFile();

	expect(fs.readFileSync(path.join(root, "game.metrics.jsonl"), "utf8")).toBe(players.map((player) => `${JSON.stringify({ turn: 1, point: "start", time: "2026-11-25T12:00:00.000Z", ...player })}\n`).join(""));
});

test("a blocked end_turn goes back to the model with its reason, and the model tries again", async () => {
	const model = scripted([reply([endTurn("call-1", false)]), reply([endTurn("call-2", true)])]);

	expect(await playTurn(await agent(), context(model))).toEqual({ ended: true });

	const second = model.doStreamCalls[1].prompt;

	expect(second.at(-2)).toMatchObject({ role: "assistant", content: [{ type: "tool-call", toolCallId: "call-1" }] });
	expect(second.at(-1)).toMatchObject({ role: "tool", content: [{ type: "tool-result", toolCallId: "call-1", output: { type: "error-text", value: expect.stringContaining("Choose a research.") as unknown } }] });
});

test("a failed call logs why it failed, and a call that goes through logs no failure", async () => {
	const debug = vi.spyOn(logger, "debug");

	await playTurn(await agent(), context(scripted([reply([endTurn("call-1", false)]), reply([endTurn("call-2", true)])])));

	const [failed, done] = debug.mock.calls.filter(([event]) => event === "tool_call");

	expect(failed[1]).toMatch(/^end_turn: failed: .*Choose a research\./);
	expect(failed[2]).toMatchObject({ ok: false, failure: expect.stringContaining("Choose a research.") as unknown });
	expect(done[1]).toBe("end_turn: done");
	expect(done[2]).not.toHaveProperty("failure");
});

test("every call in a reply runs in order, and its result goes back", async () => {
	const plan: Content = { type: "tool-call", toolCallId: "call-1", toolName: "update_plan", input: JSON.stringify({ plan: "Build a settler." }) };
	const model = scripted([reply([plan, endTurn("call-2", false)]), reply([endTurn("call-3", true)])]);

	await playTurn(await agent(), context(model));

	expect(model.doStreamCalls[1].prompt.at(-1)).toMatchObject({
		role: "tool",
		content: [
			{ toolCallId: "call-1", output: { type: "text" } },
			{ toolCallId: "call-2", output: { type: "error-text" } },
		],
	});
	expect(fs.readFileSync(path.join(folder, "plan.md"), "utf8")).toContain("Build a settler.");
});

test("the calls after an end_turn that goes through don't run", async () => {
	const plan: Content = { type: "tool-call", toolCallId: "call-2", toolName: "update_plan", input: JSON.stringify({ plan: "Too late." }) };

	await playTurn(await agent(), context(scripted([reply([endTurn("call-1", true), plan])])));

	expect(fs.existsSync(path.join(folder, "plan.md"))).toBe(false);
});

test("a congress vote that goes through ends the turn, and the model isn't called again", async () => {
	const info = vi.spyOn(logger, "info");
	const vote: Content = { type: "tool-call", toolCallId: "call-1", toolName: "vote_in_congress", input: JSON.stringify({ reason: REASON, votes: [] }) };
	const model = scripted([reply([vote]), reply([endTurn("call-2", false)])]);

	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_VoteInCongress(3, {})": { ok: true },
	});

	expect(await playTurn(await agent(), context(model))).toEqual({ ended: true });
	expect(model.doStreamCalls).toHaveLength(1);
	expect(lua().some((text) => text.includes("SentientSystems_EndTurn"))).toBe(false);
	expect(info).toHaveBeenCalledWith("turn_ended", "Player 3 ended turn 1", { player: 3, turn: 1 });
});

test("a congress vote that fails goes back to the model, and the turn plays on", async () => {
	const vote: Content = { type: "tool-call", toolCallId: "call-1", toolName: "vote_in_congress", input: JSON.stringify({ reason: REASON, votes: [] }) };
	const model = scripted([reply([vote]), reply([endTurn("call-2", true)])]);

	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_VoteInCongress(3, {})": { ok: false, reason: "There is no World Congress session to vote in." },
		"SentientSystems_EndTurn(3, true)": { ok: true },
	});

	expect(await playTurn(await agent(), context(model))).toEqual({ ended: true });
	expect(model.doStreamCalls).toHaveLength(2);
	expect(forcedEnds()).toHaveLength(1);
});

test("a reply with no tool call gets a nudge, and the model acts", async () => {
	const model = scripted([reply([{ type: "text", text: "Let me think." }]), reply([endTurn("call-1", true)])]);

	expect(await playTurn(await agent(), context(model))).toEqual({ ended: true });
	expect(model.doStreamCalls[1].prompt.at(-1)).toEqual({ role: "user", content: [{ type: "text", text: expect.stringContaining("call end_turn") as unknown }] });
});

test("replies with no tool call count as failures, and past the retries limit the turn ends with force", async () => {
	const warn = vi.spyOn(logger, "warn");
	const player = await agent();
	const model = scripted([reply([THINK]), reply([THINK]), reply([endTurn("call-1", true)])]);

	expect(await playTurn(player, context(model, { retriesPerAction: 1 }))).toEqual({ ended: true });
	expect(warn).toHaveBeenCalledWith("turn_forced", "Player 3's turn was ended with force: It reached the retries per action limit of 1, with 2 failures in a row", expect.objectContaining({ player: 3, limit: "retriesPerAction" }));
	expect(model.doStreamCalls).toHaveLength(2);
	expect(forcedEnds()).toHaveLength(1);
	expect(player.endedTurn).toBe(1);
});

test("failed actions in a row past the retries limit end the turn with force", async () => {
	const model = scripted([reply([endTurn("call-1", false)]), reply([endTurn("call-2", false)]), reply([endTurn("call-3", true)])]);

	expect(await playTurn(await agent(), context(model, { retriesPerAction: 1 }))).toEqual({ ended: true });
	expect(model.doStreamCalls).toHaveLength(2);
	expect(forcedEnds()).toHaveLength(1);
});

test("a forced end warns of the blockers it skipped on one line, and the units on another", async () => {
	const warn = vi.spyOn(logger, "warn");

	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_EndTurn(3, true)": {
			ok: true,
			skipped: { list: [{ type: "ENDTURN_BLOCKING_RESEARCH", choice: "techs" }, { type: "ENDTURN_BLOCKING_UNIT_PROMOTION" }], units: [131073, 131074] },
		},
	});

	expect(await playTurn(await agent(), context(scripted([reply([THINK])]), { retriesPerAction: 0 }))).toEqual({ ended: true });
	expect(warn.mock.calls.filter(([event]) => event.endsWith("_skipped"))).toEqual([
		["blockers_skipped", "Player 3's forced end turn skipped the blockers ENDTURN_BLOCKING_RESEARCH, ENDTURN_BLOCKING_UNIT_PROMOTION", { player: 3, blockers: [{ type: "ENDTURN_BLOCKING_RESEARCH", choice: "techs" }, { type: "ENDTURN_BLOCKING_UNIT_PROMOTION" }] }],
		["units_skipped", "Player 3's forced end turn skipped the units that needed orders: 131073, 131074", { player: 3, units: [131073, 131074] }],
	]);
});

test("a forced end with nothing left to skip warns of no blockers or units", async () => {
	const warn = vi.spyOn(logger, "warn");

	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_EndTurn(3, true)": { ok: true, skipped: { list: [], units: [] } },
	});

	expect(await playTurn(await agent(), context(scripted([reply([THINK])]), { retriesPerAction: 0 }))).toEqual({ ended: true });
	expect(warn.mock.calls.filter(([event]) => event.endsWith("_skipped"))).toEqual([]);
});

test("a forced end that fails stops the turn with both reasons, and the next signal plays it", async () => {
	const warn = vi.spyOn(logger, "warn");
	const player = await agent();
	const reason = "It reached the retries per action limit of 0, with 1 failures in a row, and the forced end turn failed: Player 4 has a deal waiting for you.";

	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_EndTurn(3, true)": { ok: false, reason: "Player 4 has a deal waiting for you." },
	});

	expect(await playTurn(player, context(scripted([reply([THINK])]), { retriesPerAction: 0 }))).toEqual({ ended: false, reason });
	expect(warn).toHaveBeenCalledWith("turn_stopped", expect.stringContaining(reason), expect.objectContaining({ limit: "retriesPerAction" }));
	expect(player.endedTurn).toBeUndefined();

	answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE, "SentientSystems_EndTurn(3, true)": { ok: true } });

	expect(await playTurn(player, context(scripted([reply([endTurn("call-1", true)])])))).toEqual({ ended: true });
});

test("an action that goes through resets the failures in a row", async () => {
	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_EndTurn(3, false)": { ok: false, reason: "Choose a research." },
		"SentientSystems_EndTurn(3, true)": { ok: true },
		"SentientSystems_SetResearch(3, \"TECH_MINING\", nil)": { ok: true },
	});

	const model = scripted([reply([THINK]), reply([research("call-1")]), reply([endTurn("call-2", false)]), reply([endTurn("call-3", true)])]);

	expect(await playTurn(await agent(), context(model, { retriesPerAction: 1 }))).toEqual({ ended: true });
});

test("a failed read doesn't count against the retries", async () => {
	const lookup: Content = { type: "tool-call", toolCallId: "call-1", toolName: "no_such_tool", input: "{}" };
	const model = scripted([reply([lookup]), reply([lookup]), reply([endTurn("call-2", true)])]);

	expect(await playTurn(await agent(), context(model, { retriesPerAction: 0 }))).toEqual({ ended: true });
});

test("the actions per turn limit ends the turn with force after that many actions, and the reply's later calls don't run", async () => {
	const warn = vi.spyOn(logger, "warn");
	const model = scripted([reply([endTurn("call-1", false), updatePlan("call-2", "Too late.")])]);

	expect(await playTurn(await agent(), context(model, { actionsPerTurn: 1 }))).toEqual({ ended: true });
	expect(warn).toHaveBeenCalledWith("turn_forced", expect.stringContaining("actions per turn limit of 1"), expect.objectContaining({ limit: "actionsPerTurn" }));
	expect(forcedEnds()).toHaveLength(1);
	expect(fs.existsSync(path.join(folder, "plan.md"))).toBe(false);
});

test("tools that don't act in the game don't count as actions", async () => {
	const model = scripted([reply([updatePlan("call-1", "Build a settler."), updatePlan("call-2", "Build a builder.")]), reply([endTurn("call-3", true)])]);

	expect(await playTurn(await agent(), context(model, { actionsPerTurn: 1 }))).toEqual({ ended: true });
});

test("an end turn that goes through ends the turn, though it reaches the actions limit", async () => {
	expect(await playTurn(await agent(), context(scripted([reply([endTurn("call-1", true)])]), { actionsPerTurn: 1 }))).toEqual({ ended: true });
});

test("the time limit stops the model call in progress, and ends the turn with force rather than cancelling it", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { model } = waitingForAbort([]);

	expect(await playTurn(await agent(), context(model, { turnMinutes: 0.0001 }), { signal: new AbortController().signal })).toEqual({ ended: true });
	expect(warn).toHaveBeenCalledWith("turn_forced", "Player 3's turn was ended with force: It reached the time per turn limit of 0.0001 minutes", expect.objectContaining({ limit: "turnMinutes" }));
	expect(forcedEnds()).toHaveLength(1);
});

test("the time limit ends the turn with force before the next tool call", async () => {
	vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

	const answer = game.onCommand;

	// The blocked end turn takes past the limit.
	game.onCommand = (stateIndex, text) => {
		if (text.includes("EndTurn(3, false)")) {
			vi.advanceTimersByTime(60_000);
		}

		return answer(stateIndex, text);
	};

	try {
		const model = scripted([reply([endTurn("call-1", false), updatePlan("call-2", "Too late.")])]);

		expect(await playTurn(await agent(), context(model, { turnMinutes: 1 }))).toEqual({ ended: true });
		expect(fs.existsSync(path.join(folder, "plan.md"))).toBe(false);
		expect(forcedEnds()).toHaveLength(1);
	} finally {
		vi.useRealTimers();
	}
});

test("a failed model call stops the turn with its reason, and sends no end turn", async () => {
	const model = scripted([]);

	model.doStream = () => Promise.reject(new APICallError({ message: "Bad key", url: "https://api.example.com", requestBodyValues: {}, statusCode: 401 }));

	expect(await playTurn(await agent(), context(model))).toEqual({ ended: false, reason: expect.stringContaining("Bad key") as unknown });
	expect(lua().some((text) => text.includes("EndTurn"))).toBe(false);
});

test("a plan's usage limit stops the run, and sends no end turn", async () => {
	const model = scripted([]);

	model.doStream = () => Promise.reject(new APICallError({ message: "Limit", url: "https://api.example.com", requestBodyValues: {}, statusCode: 429, responseBody: JSON.stringify({ code: USAGE_LIMIT_CODE }), isRetryable: false }));

	expect(await playTurn(await agent(), context(model))).toEqual({ ended: false, reason: expect.stringContaining("usage limit") as unknown, stopRun: true });
	expect(lua().some((text) => text.includes("EndTurn"))).toBe(false);
});

// A model whose stream fails mid-reply with an overloaded server for the
// first calls, then gives each reply in turn. The failure comes after some
// text, because the SDK retries a stream that fails before any output.
function overloaded(failures: number, replies: StreamResult[]): MockLanguageModelV4 {
	const model = scripted(replies);
	const answer = model.doStream.bind(model);
	let left = failures;

	model.doStream = (options) => {
		if (left === 0) {
			return answer(options);
		}

		left -= 1;
		model.doStreamCalls.push(options);

		return Promise.resolve(stream([
			{ type: "stream-start", warnings: [] },
			{ type: "text-start", id: "text-1" },
			{ type: "text-delta", id: "text-1", delta: "I'll" },
			{ type: "error", error: new APICallError({ message: "Our servers are currently overloaded.", url: "https://api.example.com", requestBodyValues: {}, statusCode: 503 }) },
		]));
	};

	return model;
}

test("a model call that fails mid-stream on a passing failure is called again after a wait that doubles", async () => {
	const warn = vi.spyOn(logger, "warn");
	const model = overloaded(2, [reply([endTurn("call-1", true)])]);

	expect(await playTurn(await agent(), { ...context(model), retryWaitMs: 5 })).toEqual({ ended: true });
	expect(model.doStreamCalls).toHaveLength(3);
	expect(warn.mock.calls.filter(([event]) => event === "model_retry").map(([, message, fields]) => [message, fields])).toEqual([
		["The anthropic model call failed: Our servers are currently overloaded. Player 3's turn calls it again in 0 seconds", expect.objectContaining({ player: 3, waitMs: 5 })],
		["The anthropic model call failed: Our servers are currently overloaded. Player 3's turn calls it again in 0 seconds", expect.objectContaining({ player: 3, waitMs: 10 })],
	]);
});

test("a model call that waits to be made again names its reason and next call, until it answers", async () => {
	const onModelWait = vi.fn();
	const model = overloaded(2, [reply([endTurn("call-1", true)])]);
	const reason = "The anthropic model call failed: Our servers are currently overloaded.";

	expect(await playTurn(await agent(), { ...context(model), retryWaitMs: 5, onModelWait })).toEqual({ ended: true });
	expect(onModelWait.mock.calls).toEqual([
		[{ reason, nextCall: "2026-11-25T12:00:00.005Z" }],
		[{ reason, nextCall: "2026-11-25T12:00:00.010Z" }],
		[undefined],
	]);
});

test("a model call that answers at once names no wait", async () => {
	const onModelWait = vi.fn();
	const model = scripted([reply([endTurn("call-1", true)])]);

	expect(await playTurn(await agent(), { ...context(model), onModelWait })).toEqual({ ended: true });
	expect(onModelWait.mock.calls).toEqual([[undefined]]);
});

test("a passing failure stops the turn once the next wait would end past the time limit", async () => {
	const warn = vi.spyOn(logger, "warn");
	const model = overloaded(1, []);

	expect(await playTurn(await agent(), { ...context(model, { turnMinutes: 1 }), retryWaitMs: 60_001 })).toEqual({ ended: false, reason: "The anthropic model call failed: Our servers are currently overloaded." });
	expect(model.doStreamCalls).toHaveLength(1);
	expect(warn).not.toHaveBeenCalledWith("model_retry", expect.anything(), expect.anything());
	expect(lua().some((text) => text.includes("EndTurn"))).toBe(false);
});

test("a game load during the wait before a model call is made again cancels the turn, and clears the wait", async () => {
	const controller = new AbortController();
	const model = overloaded(1, []);

	vi.spyOn(logger, "warn").mockImplementation((event) => {
		if (event === "model_retry") {
			controller.abort("load");
		}
	});

	const onModelWait = vi.fn();

	expect(await playTurn(await agent(), { ...context(model), retryWaitMs: 60_000, onModelWait }, { signal: controller.signal })).toEqual({ ended: false, cancelled: true });
	expect(model.doStreamCalls).toHaveLength(1);
	expect(onModelWait).toHaveBeenLastCalledWith(undefined);
});

// Each mock call spends 10 input and 5 output tokens.
test("a turn at its token limit ends with force, and the reply's tool calls don't run", async () => {
	const warn = vi.spyOn(logger, "warn");
	const model = scripted([reply([updatePlan("call-1", "Never written.")])]);

	expect(await playTurn(await agent(), context(model, { tokensPerTurn: 15 }))).toEqual({ ended: true });
	expect(forcedEnds()).toHaveLength(1);
	expect(fs.existsSync(path.join(folder, "plan.md"))).toBe(false);
	expect(warn).toHaveBeenCalledWith("turn_forced", "Player 3's turn was ended with force: It reached the tokens per turn limit of 15", expect.objectContaining({ limit: "tokensPerTurn" }));
});

test("a turn at its cost limit ends with force", async () => {
	const warn = vi.spyOn(logger, "warn");
	const model = scripted([reply([endTurn("call-1", false)])]);
	const priced = { ...NO_MODEL, price: { input: 1000, output: 1000, cacheRead: -1, cacheWrite: -1 } } as const;

	expect(await playTurn(await agent(), context(model, { costPerTurn: 0.01 }, priced))).toEqual({ ended: true });
	expect(forcedEnds()).toHaveLength(1);
	expect(warn).toHaveBeenCalledWith("turn_forced", "Player 3's turn was ended with force: It reached the cost per turn limit of $0.01", expect.objectContaining({ limit: "costPerTurn" }));
});

test("a turn under its token limit plays on, and the next turn's count starts over", async () => {
	const model = scripted([reply([research("call-1")]), reply([endTurn("call-2", true)]), reply([endTurn("call-3", true)])]);
	const limits = { tokensPerTurn: 31 };
	const shared = context(model, limits);

	expect(await playTurn(await agent(), shared)).toEqual({ ended: true });
	nextTurn();
	expect(await playTurn(await agent(), shared)).toEqual({ ended: true });
	expect(forcedEnds()).toHaveLength(2);
	expect(shared.sessionSpend).toEqual({ tokens: 45, cost: 0 });
});

test("a session at its token limit stops the run without an end turn, ahead of the turn's own limit", async () => {
	const model = scripted([reply([endTurn("call-1", true)]), reply([endTurn("call-2", true)])]);
	// Each turn reaches its limit, and the run reaches its own on the second.
	const shared = context(model, { tokensPerSession: 30, tokensPerTurn: 15 });

	expect(await playTurn(await agent(), shared)).toEqual({ ended: true });
	nextTurn();
	expect(await playTurn(await agent(), shared)).toEqual({ ended: false, reason: "The session reached its token limit of 30", stopRun: true });
	expect(forcedEnds()).toHaveLength(1);
});

test("a session at its cost limit stops the run, with the model's price", async () => {
	const model = scripted([reply([endTurn("call-1", true)])]);
	const priced = { ...NO_MODEL, price: { input: 1000, output: 1000, cacheRead: -1, cacheWrite: -1 } } as const;
	const shared = context(model, { costPerSession: 0.01 }, priced);

	expect(await playTurn(await agent(), shared)).toEqual({ ended: false, reason: "The session reached its cost limit of $0.01", stopRun: true });
	expect(shared.sessionSpend).toEqual({ tokens: 15, cost: 0.015 });
	expect(lua().some((text) => text.includes("EndTurn"))).toBe(false);
});

test("a state that can't be read stops the turn before the model is called", async () => {
	answerStash(game, { "SentientSystems_GetState(3)": {} });

	const model = scripted([]);

	expect(await playTurn(await agent(), context(model))).toMatchObject({ ended: false, reason: expect.stringContaining("The state couldn't be read") as unknown });
	expect(model.doStreamCalls).toEqual([]);
});

test("a signal on a turn the agent already ended is skipped, and sends no second end turn", async () => {
	const info = vi.spyOn(logger, "info");
	const player = await agent();
	const model = scripted([reply([endTurn("call-1", true)])]);

	await playTurn(player, context(model));

	expect(await playTurn(player, context(model))).toEqual({ ended: false, skipped: true });
	expect(model.doStreamCalls).toHaveLength(1);
	expect(lua().filter((text) => text.includes("EndTurn"))).toHaveLength(1);
	expect(info).toHaveBeenCalledWith("turn_skipped", "Player 3 already ended turn 1", { player: 3, turn: 1 });
});

test("the agent plays again once the turn number changes", async () => {
	const player = await agent();
	const model = scripted([reply([endTurn("call-1", true)]), reply([endTurn("call-2", true)])]);

	await playTurn(player, context(model));
	nextTurn();

	expect(await playTurn(player, context(model))).toEqual({ ended: true });
	expect(player.endedTurn).toBe(2);
});

test("a turn started again plays, though the agent already ended it", async () => {
	const player = await agent();
	const model = scripted([reply([endTurn("call-1", true)]), reply([endTurn("call-2", true)])]);

	await playTurn(player, context(model));

	expect(await playTurn(player, context(model), { again: true })).toEqual({ ended: true });
	expect(model.doStreamCalls).toHaveLength(2);
	expect(JSON.stringify(model.doStreamCalls[0].prompt)).not.toContain("still the same turn");
	expect(JSON.stringify(model.doStreamCalls[1].prompt)).toContain("still the same turn");
});

// The fields of each state_size record the turns logged.
function stateSizes(info: MockInstance<Logger["info"]>): LogEventFields<"state_size">[] {
	return info.mock.calls.filter(([event]) => event === "state_size").map(([, , fields]) => LOG_EVENTS.state_size.fields.parse(fields));
}

// The text of the first turn message the model was sent.
function firstMessage(model: MockLanguageModelV4): string {
	const part = model.doStreamCalls[0]?.prompt[1]?.content[0];

	return typeof part === "object" && part.type === "text" ? part.text : "";
}

test("a turn logs the bytes of its state and its turn message, and of each section, largest first", async () => {
	const info = vi.spyOn(logger, "info");
	const model = scripted([reply([endTurn("call-1", true)])]);

	await playTurn(await agent(), context(model));

	const [record] = stateSizes(info);
	const bytes = record?.sections.map((section) => section.bytes);

	expect(record).toMatchObject({ player: 3, turn: 1, stateBytes: Buffer.byteLength(JSON.stringify(MINIMAL_MODEL_STATE)), messageBytes: Buffer.byteLength(firstMessage(model)) });
	expect(record?.sections).toContainEqual({ name: "blockers", bytes: Buffer.byteLength(JSON.stringify(MINIMAL_STATE.blockers)) });
	expect(bytes).toEqual(bytes?.toSorted((a, b) => b - a));
	expect(record).not.toHaveProperty("again");
	expect(record).not.toHaveProperty("answer");
});

test("a turn started again logs its state size again, marked as started again", async () => {
	const info = vi.spyOn(logger, "info");
	const player = await agent();
	const model = scripted([reply([endTurn("call-1", true)]), reply([endTurn("call-2", true)])]);

	await playTurn(player, context(model));
	await playTurn(player, context(model), { again: true });

	expect(stateSizes(info).map(({ turn, again }) => ({ turn, again }))).toEqual([{ turn: 1, again: undefined }, { turn: 1, again: true }]);
});

test("a turn started again keeps its first start metrics lines", async () => {
	const player = await agent();
	const model = scripted([reply([endTurn("call-1", true)]), reply([endTurn("call-2", true)])]);

	logger.openFile(path.join(root, "game.log"));
	answerStash(game, {
		"SentientSystems_GetState(3)": MINIMAL_STATE,
		"SentientSystems_EndTurn(3, true)": { ok: true },
		"SentientSystems_GetMetrics()": { players: [playerMetrics(3, 25)] },
	});

	await playTurn(player, context(model));
	await playTurn(player, context(model), { again: true });
	logger.closeFile();

	expect(fs.readFileSync(path.join(root, "game.metrics.jsonl"), "utf8").trimEnd().split("\n")).toHaveLength(1);
});

test("a load onto a turn with start metrics lines keeps them, and the turns after it write again", async () => {
	const player = await agent();
	const model = scripted([1, 2, 3, 4].map((call) => reply([endTurn(`call-${String(call)}`, true)])));
	const onTurn = (turn: number): void => answerStash(game, {
		"SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn },
		"SentientSystems_EndTurn(3, true)": { ok: true },
		"SentientSystems_GetMetrics()": { players: [playerMetrics(3, 25)] },
	});

	logger.openFile(path.join(root, "game.log"));

	for (const turn of [1, 2]) {
		onTurn(turn);
		await playTurn(player, context(model));
	}

	// What the turn signal does on a game load.
	player.first = true;
	player.endedTurn = undefined;

	for (const turn of [1, 2]) {
		onTurn(turn);
		await playTurn(player, context(model));
	}

	logger.closeFile();

	const turns = fs.readFileSync(path.join(root, "game.metrics.jsonl"), "utf8").trimEnd().split("\n").map((line) => (JSON.parse(line) as { turn: number }).turn);

	expect(turns).toEqual([1, 2, 2]);
});

test("a game load during the model call cancels the turn, without a stop warning", async () => {
	const info = vi.spyOn(logger, "info");
	const warn = vi.spyOn(logger, "warn");
	const controller = new AbortController();
	const { model, started } = waitingForAbort([]);
	const turn = playTurn(await agent(), context(model), { signal: controller.signal });

	await started;
	controller.abort();

	expect(await turn).toEqual({ ended: false, cancelled: true });
	expect(info).toHaveBeenCalledWith("turn_cancelled", "Player 3's turn was cancelled, because a game loaded", { player: 3 });
	expect(warn).not.toHaveBeenCalledWith("turn_stopped", expect.anything(), expect.anything());
});

test("a stop during the model call cancels the turn and says the bridge is stopping", async () => {
	const info = vi.spyOn(logger, "info");
	const controller = new AbortController();
	const { model, started } = waitingForAbort([]);
	const turn = playTurn(await agent(), context(model), { signal: controller.signal });

	await started;
	controller.abort("stop");

	expect(await turn).toEqual({ ended: false, cancelled: true });
	expect(info).toHaveBeenCalledWith("turn_cancelled", "Player 3's turn was cancelled, because the bridge is stopping", { player: 3 });
	expect(game.commands.some(({ lua }) => lua.includes("EndTurn"))).toBe(false);
});

test("a game load during a tool call runs none of the reply's later calls", async () => {
	const controller = new AbortController();
	const answer = game.onCommand;

	game.onCommand = (stateIndex, text) => {
		if (text.includes("EndTurn")) {
			controller.abort();
		}

		return answer(stateIndex, text);
	};

	const plan: Content = { type: "tool-call", toolCallId: "call-2", toolName: "update_plan", input: JSON.stringify({ plan: "For the old game." }) };
	const model = scripted([reply([endTurn("call-1", false), plan])]);

	expect(await playTurn(await agent(), context(model), { signal: controller.signal })).toEqual({ ended: false, cancelled: true });
	expect(fs.existsSync(path.join(folder, "plan.md"))).toBe(false);
	expect(model.doStreamCalls).toHaveLength(1);
});

test("an answer turn stops when the state can't be read, and a load while it is read cancels it, before the model is called", async () => {
	const controller = new AbortController();
	const model = scripted([]);

	answerStash(game, { "SentientSystems_GetState(3)": {} });

	expect(await answerSessions(await agent(), context(model))).toMatchObject({ ended: false, reason: expect.stringContaining("The state couldn't be read") as unknown });

	controller.abort();

	expect(await answerSessions(await agent(), context(model), { signal: controller.signal })).toEqual({ ended: false, cancelled: true });
	expect(model.doStreamCalls).toEqual([]);
});

test("an answer turn logs its state size, marked as an answer turn, with its sections in bytes, not characters", async () => {
	const info = vi.spyOn(logger, "info");
	const sessions = [{ from: 4, statement: "Grüß Gott" }];
	const model = scripted([]);

	model.doStream = () => Promise.reject(new APICallError({ message: "Bad key", url: "https://api.example.com", requestBodyValues: {}, statusCode: 401 }));
	answerStash(game, { "SentientSystems_GetState(3)": { ...MINIMAL_STATE, sessions } });
	await answerSessions(await agent(), context(model));

	const [record] = stateSizes(info);

	expect(record).toMatchObject({ player: 3, turn: 1, answer: true });
	expect(record?.sections).toContainEqual({ name: "sessions", bytes: Buffer.byteLength(JSON.stringify(sessions)) });
	expect(record).not.toHaveProperty("again");
});

test("a game load while the state is read cancels the turn before the model is called", async () => {
	const controller = new AbortController();
	const model = scripted([]);

	controller.abort();

	expect(await playTurn(await agent(), context(model), { signal: controller.signal })).toEqual({ ended: false, cancelled: true });
	expect(model.doStreamCalls).toEqual([]);
});

test("a call the silent game doesn't answer waits for the game, and a load during the wait cancels the turn", async () => {
	const controller = new AbortController();
	const run = client.run.bind(client);

	// The game stops answering after the end turn.
	vi.spyOn(client, "run").mockImplementation((state, lua) => (lua === "return" ? Promise.reject(new TunerTimeoutError("No reply from the tuner in 100 ms")) : run(state, lua)));
	vi.spyOn(logger, "info").mockImplementation((event) => {
		if (event === "game_silent") {
			controller.abort();
		}
	});

	const plan: Content = { type: "tool-call", toolCallId: "call-2", toolName: "update_plan", input: JSON.stringify({ plan: "For the old game." }) };
	const model = scripted([reply([endTurn("call-1", false), plan])]);

	expect(await playTurn(await agent(), { ...context(model), gameWaitMs: 5 }, { signal: controller.signal })).toEqual({ ended: false, cancelled: true });
	expect(model.doStreamCalls).toHaveLength(1);
	expect(fs.existsSync(path.join(folder, "plan.md"))).toBe(false);
});

test("a failed call waits for the game, and the turn goes on once it answers", async () => {
	const info = vi.spyOn(logger, "info");
	const run = client.run.bind(client);
	let silences = 0;

	// The first check after the blocked end turn gets no answer.
	vi.spyOn(client, "run").mockImplementation((state, lua) => {
		if (lua === "return" && silences === 0) {
			silences += 1;

			return Promise.reject(new TunerTimeoutError("No reply from the tuner in 100 ms"));
		}

		return run(state, lua);
	});

	const model = scripted([reply([endTurn("call-1", false)]), reply([endTurn("call-2", true)])]);

	expect(await playTurn(await agent(), { ...context(model), gameWaitMs: 5 })).toEqual({ ended: true });
	expect(info).toHaveBeenCalledWith("game_answers", expect.anything(), { player: 3 });
});

test("the first turn moves memory from another game aside, and later turns read it as it is", async () => {
	const warn = vi.spyOn(logger, "warn");
	const player = await agent(true);

	addJournalEntry(player.memoryFolder, { turn: 40, text: "From another game." });
	await playTurn(player, context(scripted([reply([endTurn("call-1", true)])])));

	expect(player.first).toBe(false);
	expect(warn).toHaveBeenCalledWith("memory_warning", expect.stringContaining("another game"), { player: 3 });
	expect(fs.existsSync(player.memoryFolder)).toBe(false);

	addJournalEntry(player.memoryFolder, { turn: 40, text: "Kept." });
	nextTurn();

	const model = scripted([reply([endTurn("call-1", true)])]);

	await playTurn(player, context(model));

	expect(JSON.stringify(model.doStreamCalls[0].prompt)).toContain("Kept.");
	expect(fs.existsSync(player.memoryFolder)).toBe(true);
});

// Pauses the run once a model call answers, before its tool calls run.
function pauseAfterModelCall(pause: ReturnType<typeof runPause>): void {
	vi.spyOn(logger, "log").mockImplementation((_level, event) => {
		if (event === "model_call") {
			pause.pause();
		}
	});
}

// Gives the turn time to move on, if a pause doesn't hold it.
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

test("a pause holds the turn's next model call until the resume", async () => {
	const pause = runPause();
	const model = scripted([reply([endTurn("call-1", true)])]);

	pause.pause();

	const turn = playTurn(await agent(), { ...context(model), pause });

	await settle();
	expect(model.doStreamCalls).toHaveLength(0);

	pause.resume();

	expect(await turn).toEqual({ ended: true });
});

test("a pause during a model call lets it answer, and holds its tool calls until the resume", async () => {
	const pause = runPause();
	const model = scripted([reply([endTurn("call-1", true)])]);

	pauseAfterModelCall(pause);

	const turn = playTurn(await agent(), { ...context(model), pause });

	await settle();
	expect(model.doStreamCalls).toHaveLength(1);
	expect(lua().some((text) => text.includes("EndTurn"))).toBe(false);

	pause.resume();

	expect(await turn).toEqual({ ended: true });
});

test("a stop during a pause cancels the held turn, and sends no end turn", async () => {
	const pause = runPause();
	const controller = new AbortController();

	pauseAfterModelCall(pause);

	const turn = playTurn(await agent(), { ...context(scripted([reply([endTurn("call-1", true)])])), pause }, { signal: controller.signal });

	await settle();
	controller.abort("stop");

	expect(await turn).toEqual({ ended: false, cancelled: true });
	expect(lua().some((text) => text.includes("EndTurn"))).toBe(false);
});

test("a pause during a wait for a passing failure holds the next call until the resume", async () => {
	const pause = runPause();
	const model = overloaded(1, [reply([endTurn("call-1", true)])]);

	vi.spyOn(logger, "warn").mockImplementation((event) => {
		if (event === "model_retry") {
			pause.pause();
		}
	});

	const turn = playTurn(await agent(), { ...context(model), pause, retryWaitMs: 1 });

	await settle();
	expect(model.doStreamCalls).toHaveLength(1);

	pause.resume();

	expect(await turn).toEqual({ ended: true });
	expect(model.doStreamCalls).toHaveLength(2);
});

test("a stop in a pause before the first model call cancels the turn, with no model call", async () => {
	const pause = runPause();
	const controller = new AbortController();
	const model = scripted([reply([endTurn("call-1", true)])]);

	pause.pause();

	const turn = playTurn(await agent(), { ...context(model), pause }, { signal: controller.signal });

	await settle();
	controller.abort("stop");

	expect(await turn).toEqual({ ended: false, cancelled: true });
	expect(model.doStreamCalls).toHaveLength(0);
});
