// Tests for control/runs.ts: runs start and stop against the fake game, with
// the end-turn-only runner, so no model is called.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { endTurnOnlyRunner } from "../../src/agents/runners/end-turn-only-runner.js";
import { modelClientRunner } from "../../src/agents/runners/model-client-runner.js";
import type { AgentRunner } from "../../src/agents/runners/shared.js";
import { type Config, DEFAULT_LIMITS, NO_PRICE } from "../../src/config.js";
import { actionsFor } from "../../src/control/actions.js";
import type { StartMcp } from "../../src/control/mcp-server.js";
import { mcpConfigurations } from "../../src/mcp/configuration.js";
import { type Connection, type ControlContext, type RunStatus, createControl } from "../../src/control/runs.js";
import type { CoreEvent } from "../../src/events.js";
import { Logger } from "../../src/log.js";
import type { FactsResult } from "../../src/model/model-facts.js";
import type { SetupChoice } from "../../src/model/setup.js";
import type { SecretResult } from "../../src/model/providers/mode.js";
import type { CallModeSupport, ProviderDef, SignIn } from "../../src/model/providers/provider.js";
import { TunerClient } from "../../src/tuner/client.js";
import { answerStash } from "../mcp/tools.js";
import { configWithKeys, realProviders } from "../model/fake-providers.js";
import { type StreamResult, reply, replying } from "../model/mock-model.js";
import { MINIMAL_STATE } from "../state/minimal-state.js";
import { type CommandResult, type FakeGame, startGame } from "../tuner/fake-game.js";

const TURN_3: CoreEvent = { type: "turn", playerId: 3, turn: 1, again: false };
const FORCED_END = "SentientSystems_EndTurn(3, true)";

let game: FakeGame;
let client: TunerClient;
let root: string;
let logger: Logger;

beforeEach(async () => {
	({ game, client } = await startGame());
	root = fs.mkdtempSync(path.join(os.tmpdir(), "runs-"));
	logger = new Logger("error");
	answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE, [FORCED_END]: { ok: true } });
});

afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
});

// The real providers, with an OpenAI API key mode that is always ready, lists
// model-a, and plays with the runner, the end-turn-only runner if none is
// given.
function readyOpenAi(runner: AgentRunner = endTurnOnlyRunner()): ProviderDef[] {
	return realProviders().map(({ name, modes }) => ({
		name,
		modes: { "api-key": { ...modes["api-key"] as CallModeSupport, ready: () => ({ ok: true }), listModels: () => Promise.resolve({ ok: true, models: [{ id: "model-a", name: "model-a", efforts: ["provider-default", "low"] }] }), runner: () => ({ ok: true, runner }) } },
	}));
}

const NO_FACTS = (): Promise<FactsResult> => Promise.resolve({ ok: true, facts: {} });

const CHOICE: SetupChoice = { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default" };

// A runner whose mock model ends each turn, with the mock's usage.
function endingRunner(): AgentRunner {
	const endTurn = (): StreamResult => reply([{ type: "tool-call", toolCallId: "call-1", toolName: "end_turn", input: JSON.stringify({ reason: "Done." }) }]);

	return modelClientRunner({ model: replying(endTurn), provider: "openai", mode: "api-key", effort: "" });
}

// Answers the stash calls, and the resync with the lines given.
function answerWithResync(values: Record<string, unknown>, resync: CommandResult): void {
	answerStash(game, values);

	const stash = game.onCommand;

	game.onCommand = (stateIndex, lua) => lua === "SentientSystems_Resync()" ? resync : stash(stateIndex, lua);
}

function pickedConfig(): Config {
	return { ...configWithKeys({ openai: { apiKey: "key" } }), model: { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE } };
}

interface Options {
	config?: Config;
	connection?: Connection;
	endTurnOnly?: boolean;
	turnCount?: number;
	providers?: ProviderDef[];
	facts?: () => Promise<FactsResult>;
	exitAfterStop?: boolean;
	ready?: boolean;
	startMcp?: StartMcp;
}

const MCP_URL = "http://127.0.0.1:3000/mcp";
const SERVING: RunStatus["mcpServer"] = { state: "serving", url: MCP_URL, configurations: mcpConfigurations(MCP_URL) };

// Serves at MCP_URL with no port, and records each close.
function fakeMcp(): { startMcp: StartMcp; close: ReturnType<typeof vi.fn> } {
	const close = vi.fn(() => Promise.resolve());

	return { startMcp: () => Promise.resolve({ ok: true, http: { url: MCP_URL, close } }), close };
}

// A control whose exit is a mock, and that exits after each stop unless the
// options say not to. Its front end is attached, and it starts on the
// built-in agent, unless the options say not to. turnCount is the config
// file's.
function control(options: Options = {}): { control: ReturnType<typeof createControl>; exit: ReturnType<typeof vi.fn>; context: ControlContext } {
	const { config: given = configWithKeys({}), connection = "agent", endTurnOnly = true, turnCount, providers = readyOpenAi(), facts = NO_FACTS, exitAfterStop = true, ready = true, startMcp = fakeMcp().startMcp } = options;
	const config = turnCount === undefined ? given : { ...given, limits: { ...given.limits, turnsPerSession: turnCount } };
	const exit = vi.fn();
	const context: ControlContext = {
		started: { config, path: path.join(root, "sentient-systems.yaml"), endTurnOnly },
		client,
		logger,
		knowledge: new Map(),
		memory: (playerID) => path.join(root, `player-${playerID}`),
		providers,
		facts,
		exit,
		exitAfterStop,
		now: () => new Date("2026-12-07T12:00:00Z"),
		startMcp,
		connection,
	};

	const runs = createControl(context);

	if (ready) {
		runs.ready();
	}

	return { control: runs, exit, context };
}

function sent(): string[] {
	return game.commands.map(({ lua }) => lua);
}

// Resolves once exit is called.
function stopped(exit: ReturnType<typeof vi.fn>): Promise<void> {
	return vi.waitFor(() => expect(exit).toHaveBeenCalledOnce());
}

// Resolves once a run of a bridge that stays open has stopped.
function idle(runs: ReturnType<typeof createControl>): Promise<void> {
	return vi.waitFor(() => expect(runs.status().phase).toBe("idle"));
}

// A turn short of the turn count plays on.
test("with --end-turn-only, a run ends each turn with force and calls no model", async () => {
	const info = vi.spyOn(logger, "info");
	const { control: runs, exit } = control({ turnCount: 2 });

	await runs.start();
	runs.onEvent(TURN_3);

	await vi.waitFor(() => expect(sent()).toContain(`SentientSystems_Stash(${FORCED_END})`));
	expect(info).toHaveBeenCalledWith("end_turn_only", expect.any(String));
	expect(exit).not.toHaveBeenCalled();
});

test("with the MCP connection, a start plays no agent, also with --end-turn-only", async () => {
	const { control: runs } = control({ connection: "mcp" });

	await runs.start();
	runs.onEvent(TURN_3);
	await new Promise((resolve) => setTimeout(resolve, 20));

	expect(sent()).toEqual([]);
	expect(runs.status()).toMatchObject({ phase: "idle", actions: { start: { acts: false, reason: "The MCP client plays the turns" } } });
});

test("an applied setup plays the turns, and warns that no spending limit is set", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false });

	await runs.applySetup(CHOICE, { save: false });
	await runs.start();
	runs.onEvent(TURN_3);

	await vi.waitFor(() => expect(sent()).toContain(`SentientSystems_Stash(${FORCED_END})`));
	expect(warn).toHaveBeenCalledWith("spend_warning", expect.stringContaining("No spending limit is set"));
});

test("a start with no setup applied plays nothing", async () => {
	const { control: runs } = control({ endTurnOnly: false });

	await runs.start();
	runs.onEvent(TURN_3);
	await new Promise((resolve) => setTimeout(resolve, 20));

	expect(sent()).toEqual([]);
	expect(runs.status()).toMatchObject({ phase: "idle", setup: "none", actions: { start: { acts: false, reason: "No setup is applied" } } });
});

test("a run stops at the config file's turn count, once, and reports what it spent", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit } = control({ turnCount: 1 });

	await runs.start();
	runs.onEvent(TURN_3);
	await stopped(exit);

	expect(runs.status().phase).toBe("idle");
	expect(warn).toHaveBeenCalledWith("stopped", "Stopped the run: The session played its turn count of 1. The run spent 0 tokens", { reason: "The session played its turn count of 1", tokens: 0, cost: 0 });
});

// Answers the stash calls for the game turn given, which the next turn
// signal names.
function onTurn(turn: number): CoreEvent {
	answerStash(game, { "SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn }, [FORCED_END]: { ok: true } });

	return { type: "turn", playerId: 3, turn, again: false };
}

// A count from the run's start would stop after the second turn.
test("a turn count set during a run counts from there", async () => {
	const info = vi.spyOn(logger, "info");
	const { control: runs, exit } = control();
	const endedTurns = (count: number): Promise<void> => vi.waitFor(() => expect(info.mock.calls.filter(([event]) => event === "turn_ended")).toHaveLength(count));

	await runs.start();
	runs.onEvent(TURN_3);
	await endedTurns(1);

	expect(runs.setLimits({ turnsPerSession: 2 }, { save: false })).toEqual({ ok: true });

	runs.onEvent(onTurn(2));
	await endedTurns(2);

	expect(runs.status().phase).toBe("running");

	runs.onEvent(onTurn(3));
	await stopped(exit);
});

// A count from each start would let the second start play two more turns.
test("the turn count goes on across runs, a start at it refuses, and a refused count changes nothing", async () => {
	const { control: runs } = control({ turnCount: 2, exitAfterStop: false });

	expect(runs.setLimits({ turnsPerSession: 0 }, { save: false })).toEqual({ ok: false, errors: ["limits.turnsPerSession: Write -1 for no limit, or a whole number above 0, with no quotes"] });

	await runs.start();
	runs.onEvent(onTurn(1));
	await vi.waitFor(() => expect(runs.status().limits.counted.turnsPerSession).toBe(1));
	runs.onEvent(onTurn(2));
	await idle(runs);
	await runs.start();

	expect(runs.status()).toMatchObject({ phase: "idle", actions: { start: { acts: false, reason: "The session played its turn count of 2" } } });
	expect(runs.setLimits({ turnsPerSession: 1 }, { save: false })).toEqual({ ok: true });
	expect(runs.status().limits).toMatchObject({ values: { turnsPerSession: 3 }, counted: { turnsPerSession: 2 } });

	await runs.start();
	runs.onEvent(onTurn(3));
	await idle(runs);

	expect(runs.status().limits.counted.turnsPerSession).toBe(3);
});

test("a turn count of -1 plays on", async () => {
	const info = vi.spyOn(logger, "info");
	const { control: runs, exit } = control({ turnCount: 1 });

	runs.setLimits({ turnsPerSession: -1 }, { save: false });
	await runs.start();
	runs.onEvent(TURN_3);
	await vi.waitFor(() => expect(info).toHaveBeenCalledWith("turn_ended", expect.any(String), expect.anything()));

	expect(exit).not.toHaveBeenCalled();
});

test("a stop while the run stops does nothing more", async () => {
	const { control: runs, exit } = control();

	await runs.start();
	await Promise.all([runs.stop("Ctrl+C was pressed"), runs.stop("Ctrl+C was pressed")]);

	expect(exit).toHaveBeenCalledOnce();
});

test("a run stops when a turn stops it", async () => {
	answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE, [FORCED_END]: { ok: false, reason: "A diplomacy session is open." } });

	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit } = control();

	await runs.start();
	runs.onEvent(TURN_3);
	await stopped(exit);

	expect(warn).toHaveBeenCalledWith("stopped", expect.stringContaining("A turn stopped the run"), expect.anything());
});

// The limit is set while the turn reads the game's state, before its first
// model call.
test("a spending limit set during a run stops it at the next model call, and writes no config file", async () => {
	answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE, "SentientSystems_EndTurn(3, false)": { ok: true } });

	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit, context } = control({ config: pickedConfig(), endTurnOnly: false, providers: readyOpenAi(endingRunner()) });
	const stash = game.onCommand;

	await runs.applySetup(CHOICE, { save: false });

	game.onCommand = (stateIndex, lua) => {
		if (lua.includes("SentientSystems_GetState(3)")) {
			expect(runs.setLimits({ tokensPerSession: 1 }, { save: false })).toEqual({ ok: true });
		}

		return stash(stateIndex, lua);
	};

	await runs.start();
	runs.onEvent(TURN_3);
	await stopped(exit);

	expect(warn).toHaveBeenCalledWith("turn_stopped", expect.stringContaining("token limit of 1"), expect.objectContaining({ limit: "tokensPerSession", stopRun: true }));
	expect(sent()).not.toContain("SentientSystems_Stash(SentientSystems_EndTurn(3, false))");
	expect(context.started.config.limits.tokensPerSession).toBe(-1);
	expect(fs.existsSync(context.started.path)).toBe(false);
});

test("a run stops when the game is over", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit } = control();

	await runs.start();
	runs.onEvent({ type: "game_over", turn: 91, victory: "VICTORY_CULTURE", winners: [3] });
	await stopped(exit);

	expect(warn).toHaveBeenCalledWith("stopped", expect.stringContaining("The game ended with VICTORY_CULTURE"), expect.anything());
});

const GAME_EXIT: CoreEvent = { type: "game_exit", turn: 1 };

test("a bridge that exits after its stop stops the run and exits when the player exits to the main menu", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit } = control();

	await runs.start();
	runs.onEvent(TURN_3);
	await vi.waitFor(() => expect(sent()).toContain(`SentientSystems_Stash(${FORCED_END})`));
	runs.onEvent(GAME_EXIT);
	await stopped(exit);

	expect(warn).toHaveBeenCalledWith("stopped", "Stopped the run: The player exited to the main menu. The run spent 0 tokens", expect.anything());
});

// The player may load another game, and the run plays its turns.
test("a bridge that stays open keeps the run when the player exits to the main menu", async () => {
	const { control: runs, exit } = control({ exitAfterStop: false });

	await runs.start();
	runs.onEvent(GAME_EXIT);
	await new Promise((resolve) => setTimeout(resolve, 20));

	expect(runs.status().phase).toBe("running");
	expect(exit).not.toHaveBeenCalled();
});

test("an exit line with no run stops nothing", async () => {
	const { control: runs, exit } = control();

	runs.onEvent(GAME_EXIT);
	await new Promise((resolve) => setTimeout(resolve, 20));

	expect(runs.status().phase).toBe("idle");
	expect(exit).not.toHaveBeenCalled();
});

test("a stop with no run does nothing, and a quit exits", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit } = control();

	runs.onEvent(TURN_3);
	await runs.stop("x was pressed");

	expect(exit).not.toHaveBeenCalled();

	await runs.quit("q was pressed");

	expect(exit).toHaveBeenCalledOnce();
	expect(warn).not.toHaveBeenCalledWith("stopped", expect.any(String), expect.anything());
	expect(sent()).toEqual([]);
});

test("in a terminal, a stop keeps the bridge open, and a quit stops the run and exits once", async () => {
	const { control: runs, exit } = control({ exitAfterStop: false });

	await runs.start();
	await runs.stop("x was pressed");

	expect(runs.status().phase).toBe("idle");
	expect(exit).not.toHaveBeenCalled();

	await runs.start();
	await Promise.all([runs.quit("q was pressed"), runs.quit("q was pressed")]);

	expect(exit).toHaveBeenCalledOnce();
});

// The phase each exit sees.
function phasesAtExit(runs: ReturnType<typeof createControl>, exit: ReturnType<typeof vi.fn>): string[] {
	const phases: string[] = [];

	exit.mockImplementation(() => {
		phases.push(runs.status().phase);
	});

	return phases;
}

test("a quit exits before the run goes idle", async () => {
	const { control: runs, exit } = control({ exitAfterStop: false });
	const phases = phasesAtExit(runs, exit);

	await runs.start();
	await runs.quit("q was pressed");

	expect(phases).toEqual(["stopping"]);
});

test("a quit while a stop is in progress exits before the run goes idle", async () => {
	const { control: runs, exit } = control({ exitAfterStop: false });
	const phases = phasesAtExit(runs, exit);

	await runs.start();

	const stopping = runs.stop("x was pressed");

	await runs.quit("Ctrl+C was pressed");
	await stopping;

	expect(phases).toEqual(["stopping"]);
});

test("a stop with exitAfterStop exits before the run goes idle", async () => {
	const { control: runs, exit } = control();
	const phases = phasesAtExit(runs, exit);

	await runs.start();
	await runs.stop("Ctrl+C was pressed");

	expect(phases).toEqual(["stopping"]);
});

test("a stop called while the run stops resolves once the run has stopped", async () => {
	const { control: runs } = control({ exitAfterStop: false });

	await runs.start();

	const first = runs.stop("x was pressed");

	expect(runs.status().phase).toBe("stopping");

	await runs.stop("q was pressed");

	expect(runs.status().phase).toBe("idle");
	await first;
});

// The game goes on to turn 2 while no run plays, as an AI's turn would.
test("a start after a stop plays a new run from the resync's turn, with its own spend", async () => {
	answerWithResync({ "SentientSystems_GetState(3)": MINIMAL_STATE, "SentientSystems_EndTurn(3, false)": { ok: true } }, { output: ["[SENTIENTSYSTEMS] AGENT_TURN 3 1"] });

	const warn = vi.spyOn(logger, "warn");
	const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, turnCount: 1, providers: readyOpenAi(endingRunner()), exitAfterStop: false });

	await runs.applySetup(CHOICE, { save: false });
	await runs.start();
	await idle(runs);
	answerWithResync({ "SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn: 2 }, "SentientSystems_EndTurn(3, false)": { ok: true } }, { output: ["[SENTIENTSYSTEMS] AGENT_TURN 3 2"] });
	// The first run reached the turn count, so the second plays one more.
	runs.setLimits({ turnsPerSession: 1 }, { save: false });

	await runs.start();
	await idle(runs);

	const ends = sent().filter((lua) => lua === "SentientSystems_Stash(SentientSystems_EndTurn(3, false))");
	const spends = warn.mock.calls.filter(([event]) => event === "stopped").map(([, msg]) => (msg as string).split(". The run spent ")[1]);

	expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(2);
	expect(ends).toHaveLength(2);
	expect(sent().indexOf("SentientSystems_Resync()", sent().indexOf("SentientSystems_Stash(SentientSystems_EndTurn(3, false))"))).toBeGreaterThan(0);
	expect(spends).toHaveLength(2);
	expect(spends[1]).toBe(spends[0]);
	expect(spends[0]).not.toBe("0 tokens");
});

test("a start while a run plays does nothing", async () => {
	answerWithResync({}, {});

	const { control: runs } = control();

	await runs.start();

	await runs.start();
	expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(1);
});

describe("pause", () => {
	const FORCED_STASH = `SentientSystems_Stash(${FORCED_END})`;

	// Gives the turn time to move on, if the pause doesn't hold it.
	const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

	test("holds the run's turn until the resume, and logs both", async () => {
		const info = vi.spyOn(logger, "info");
		const { control: runs } = control({ exitAfterStop: false });

		await runs.start();
		runs.pause();
		runs.onEvent(TURN_3);
		await settle();

		expect(runs.status().phase).toBe("paused");
		expect(sent()).not.toContain(FORCED_STASH);

		runs.resume();

		await vi.waitFor(() => expect(sent()).toContain(FORCED_STASH));
		expect(runs.status().phase).toBe("running");
		expect(info).toHaveBeenCalledWith("paused", expect.any(String));
		expect(info).toHaveBeenCalledWith("resumed", expect.any(String));
	});

	test("does nothing with no run, and a repeat pause or resume changes nothing", async () => {
		const { control: runs } = control({ exitAfterStop: false });
		const phases: string[] = [];

		runs.onStatus(({ phase }) => phases.push(phase));
		runs.pause();
		runs.resume();
		await runs.start();
		runs.resume();
		runs.pause();
		runs.pause();
		runs.resume();
		runs.resume();

		expect(phases).toEqual(["running", "paused", "running"]);
	});

	test("a stop while paused cancels the held turn, and the next run plays unpaused", async () => {
		const { control: runs } = control({ exitAfterStop: false });

		await runs.start();
		runs.pause();
		runs.onEvent(TURN_3);
		runs.pause();
		await runs.stop("x was pressed");

		expect(runs.status().phase).toBe("idle");
		expect(sent()).not.toContain(FORCED_STASH);
		runs.pause();
		expect(runs.status().phase).toBe("idle");

		await runs.start();
		runs.onEvent(TURN_3);

		await vi.waitFor(() => expect(sent()).toContain(FORCED_STASH));
		expect(runs.status().phase).toBe("running");
	});

	test("a start while paused does nothing", async () => {
		answerWithResync({}, {});

		const { control: runs } = control({ exitAfterStop: false });

		await runs.start();
		runs.pause();

		await runs.start();
		expect(runs.status().phase).toBe("paused");
		expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(1);
	});
});

test("a start before the game connects leaves the resync to the connect", async () => {
	client = new TunerClient();

	const { control: runs } = control();

	await runs.start();

	expect(sent()).toEqual([]);
});

test("a resync that fails warns, and the run goes on", async () => {
	answerWithResync({}, { luaError: "boom" });

	const warn = vi.spyOn(logger, "warn");
	const { control: runs } = control();

	await runs.start();
	expect(warn).toHaveBeenCalledWith("resync_failed", expect.stringContaining("The resync failed in the game"));
});

test("with --end-turn-only, a start after a stop keeps the runner and asks nothing", async () => {
	answerWithResync({}, {});

	const info = vi.spyOn(logger, "info");
	const { control: runs } = control({ exitAfterStop: false });

	await runs.start();
	await runs.stop("Ctrl+C was pressed");

	await runs.start();
	expect(info.mock.calls.filter(([event]) => event === "end_turn_only")).toHaveLength(1);
	expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(2);
});

test("a start after a stop plays the applied setup again", async () => {
	answerWithResync({}, {});

	const info = vi.spyOn(logger, "info");
	const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, exitAfterStop: false });

	await runs.applySetup(CHOICE, { save: false });
	await runs.start();
	await runs.stop("Ctrl+C was pressed");

	await runs.start();
	expect(runs.status().phase).toBe("running");
	expect(info.mock.calls.filter(([event]) => event === "model_chosen")).toHaveLength(1);
});

describe("actions", () => {
	test("while launching, a call refuses with the reason and only a quit acts", async () => {
		const { control: runs, exit } = control({ ready: false });

		await runs.start();
		expect(runs.setLimits({ costPerSession: 5 }, { save: false })).toEqual({ ok: false, errors: ["The bridge is starting"] });
		expect(runs.setLimits({ turnsPerSession: 3 }, { save: false })).toEqual({ ok: false, errors: ["The bridge is starting"] });
		runs.useConfigValue("costPerSession");
		expect(runs.status()).toMatchObject({ phase: "idle", limits: { values: { turnsPerSession: -1 }, overrides: [] }, actions: { start: { acts: false, reason: "The bridge is starting" }, quit: { acts: true } } });

		await runs.quit("The control API couldn't start");

		expect(exit).toHaveBeenCalledOnce();
	});

	test("while quitting, a call does nothing, and a second quit resolves with the first", async () => {
		const { control: runs, exit } = control({ exitAfterStop: false });
		let release: () => void = () => undefined;
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});

		exit.mockReturnValue(held);
		await runs.start();

		const first = runs.quit("q was pressed");
		const second = runs.quit("Ctrl+C was pressed");

		expect(runs.setLimits({ turnsPerSession: 3 }, { save: false })).toEqual({ ok: false, errors: ["The bridge is quitting"] });
		expect(runs.status().actions.quit).toEqual({ acts: false, reason: "The bridge is quitting" });

		await vi.waitFor(() => expect(exit).toHaveBeenCalledOnce());
		release();
		await Promise.all([first, second]);
		runs.pause();
		await runs.stop("x was pressed");

		expect(exit).toHaveBeenCalledOnce();
		expect(runs.status().phase).toBe("idle");
	});

	test("a quit while a stop that exits the bridge is in progress resolves with that stop", async () => {
		const { control: runs, exit } = control();

		await runs.start();

		const stopping = runs.stop("x was pressed");

		await runs.quit("q was pressed");

		expect(exit).toHaveBeenCalledOnce();
		await stopping;
	});

	test("the status lists the actions on each change", async () => {
		const { control: runs } = control({ exitAfterStop: false });
		const actions: RunStatus["actions"][] = [];

		runs.onStatus((status) => actions.push(status.actions));
		await runs.start();
		runs.pause();

		expect(actions).toEqual([actionsFor({ session: "ready", connection: "agent", phase: "running", setup: "applied", signIn: { state: "none" } }), actionsFor({ session: "ready", connection: "agent", phase: "paused", setup: "applied", signIn: { state: "none" } })]);
	});
});

describe("connection", () => {
	test("is none until a connect, and each switch logs and sends the status once", () => {
		const info = vi.spyOn(logger, "info");
		const { control: runs } = control({ connection: "none" });
		const connections: Connection[] = [];

		expect(runs.status().connection).toBe("none");

		runs.onStatus(({ connection }) => connections.push(connection));

		expect(runs.connect("mcp", { save: false })).toEqual({ ok: true });
		expect(runs.connect("mcp", { save: false })).toEqual({ ok: true });
		expect(runs.connect("agent", { save: false })).toEqual({ ok: true });
		expect(runs.toMainMenu()).toEqual({ ok: true });
		expect(connections).toEqual(["mcp", "agent", "none"]);
		expect(info).toHaveBeenCalledWith("connection", expect.any(String), { connection: "mcp" });
	});

	test("saves each choice with save, keeping the file's comments, and the Main menu keeps it", () => {
		const { control: runs, context } = control({ connection: "none" });
		const file = context.started.path;

		fs.writeFileSync(file, "# Who plays.\nconnection: \"\"\n");
		runs.connect("mcp", { save: true });
		runs.toMainMenu();

		expect(fs.readFileSync(file, "utf8")).toBe("# Who plays.\nconnection: \"mcp\"\n");
		expect(context.started.config.connection).toBe("mcp");

		runs.connect("agent", { save: false });

		expect(fs.readFileSync(file, "utf8")).toBe("# Who plays.\nconnection: \"mcp\"\n");
	});

	test("warns when the choice can't be saved, and still switches", () => {
		const warn = vi.spyOn(logger, "warn");
		const { control: runs, context } = control({ connection: "none" });

		context.started.path = path.join(root, "missing", "sentient-systems.yaml");

		expect(runs.connect("agent", { save: true })).toEqual({ ok: true });
		expect(runs.status().connection).toBe("agent");
		expect(context.started.config.connection).toBe("");
		expect(warn).toHaveBeenCalledWith("connection_warning", expect.stringMatching(/^Couldn't save the connection to .*, so the next start opens on the one saved before: /));
	});

	test("the Main menu keeps the applied setup for the next built-in agent", async () => {
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false });

		await runs.applySetup(CHOICE, { save: false });
		runs.toMainMenu();

		expect(runs.status()).toMatchObject({ setup: "applied", actions: { start: { acts: false, reason: "No connection is chosen" } } });

		runs.connect("agent", { save: false });

		expect(runs.status()).toMatchObject({ setup: "applied", model: { id: "model-a" }, actions: { start: { acts: true } } });
	});

	test.each([["running", (): void => undefined], ["paused", (runs: ReturnType<typeof createControl>): void => runs.pause()]] as const)("refuses a switch while the run is %s, and changes nothing", async (_phase, hold) => {
		const { control: runs } = control({ exitAfterStop: false });

		await runs.start();
		hold(runs);

		expect(runs.connect("mcp", { save: false })).toEqual({ ok: false, errors: ["A run plays"] });
		expect(runs.toMainMenu()).toEqual({ ok: false, errors: ["A run plays"] });
		expect(runs.status().connection).toBe("agent");
		await runs.stop("x was pressed");
	});

	test("refuses the Main menu while it is open, and a switch while launching", () => {
		expect(control({ connection: "none" }).control.toMainMenu()).toEqual({ ok: false, errors: ["No connection is chosen"] });
		expect(control({ connection: "none", ready: false }).control.connect("agent", { save: false })).toEqual({ ok: false, errors: ["The bridge is starting"] });
	});

	test("with MCP, refuses the limits and the setup with the reason", async () => {
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, connection: "mcp" });
		const reason = "The MCP client plays the turns";

		expect(runs.setLimits({ costPerSession: 5 }, { save: false })).toEqual({ ok: false, errors: [reason] });
		expect(await runs.applySetup(CHOICE, { save: false })).toEqual({ ok: false, errors: [reason], problems: {} });
		expect(await runs.signIn("openai")).toEqual({ ok: false, errors: [reason] });
	});
});

describe("MCP server", () => {
	test("serves from the start when the launch's connection is MCP, and logs it, saving nothing", async () => {
		const info = vi.spyOn(logger, "info");
		const { control: runs, context } = control({ connection: "mcp", ready: false });

		expect(runs.status().connection).toBe("mcp");
		await vi.waitFor(() => expect(runs.status().mcpServer).toEqual(SERVING));
		expect(info).toHaveBeenCalledWith("connection", expect.any(String), { connection: "mcp" });
		expect(fs.existsSync(context.started.path)).toBe(false);
	});

	test("serves while the connection is MCP, and closes when it leaves", async () => {
		const { startMcp, close } = fakeMcp();
		const { control: runs } = control({ connection: "none", startMcp });
		const states: RunStatus["mcpServer"][] = [];

		runs.onStatus(({ mcpServer }) => states.push(mcpServer));
		runs.connect("mcp", { save: false });
		await vi.waitFor(() => expect(runs.status().mcpServer).toEqual(SERVING));
		runs.connect("agent", { save: false });
		await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());

		expect(states).toEqual([{ state: "starting" }, SERVING, { state: "off" }]);
	});

	test("reports a server that can't start, and starts again from the Main menu", async () => {
		const startMcp = vi.fn<StartMcp>().mockResolvedValueOnce({ ok: false, reason: "Port 3000 is taken" }).mockImplementation(fakeMcp().startMcp);
		const { control: runs } = control({ connection: "mcp", startMcp });

		await vi.waitFor(() => expect(runs.status().mcpServer).toEqual({ state: "failed", reason: "Port 3000 is taken" }));
		runs.toMainMenu();
		runs.connect("mcp", { save: false });
		await vi.waitFor(() => expect(runs.status().mcpServer).toEqual(SERVING));
	});

	test("closes before the bridge exits", async () => {
		const { startMcp, close } = fakeMcp();
		const { control: runs, exit } = control({ connection: "mcp", startMcp });

		await vi.waitFor(() => expect(runs.status().mcpServer.state).toBe("serving"));
		exit.mockImplementation(() => expect(close).toHaveBeenCalledOnce());
		await runs.quit("q was pressed");

		expect(exit).toHaveBeenCalledOnce();
	});
});

describe("status", () => {
	test("goes from idle to running, stopping, and idle, with --end-turn-only applied from the start", async () => {
		const { control: runs } = control();
		const phases: string[] = [];
		const noLimits = { values: { turnsPerSession: -1, tokensPerTurn: -1, tokensPerSession: -1, costPerTurn: -1, costPerSession: -1 }, counted: { turnsPerSession: 0, tokensPerSession: 0, costPerSession: 0 }, overrides: [] };

		const actions = actionsFor({ session: "ready", connection: "agent", phase: "idle", setup: "applied", signIn: { state: "none" } });

		const links = { game: "connected", modelWait: undefined };

		expect(runs.status()).toEqual({ session: "ready", ...links, connection: "agent", mcpServer: { state: "off" }, phase: "idle", setup: "applied", signIn: { state: "none" }, actions, model: undefined, mode: "end-turn-only", turn: undefined, limits: noLimits, logLevel: "error" });

		runs.onStatus(({ phase }) => phases.push(phase));
		await runs.start();
		await runs.stop("Ctrl+C was pressed");

		expect(phases).toEqual(["running", "stopping", "idle"]);
		expect(runs.status()).toMatchObject({ phase: "idle", model: undefined, mode: "end-turn-only" });
	});

	test("names the noisiest level the logger writes", () => {
		const { control: runs } = control();

		logger.level = "info";

		expect(runs.status().logLevel).toBe("info");
	});

	test("the session is launching until the front end is attached, and a second ready changes nothing", () => {
		const { control: runs } = control({ ready: false });
		const sessions: string[] = [];

		expect(runs.status().session).toBe("launching");

		runs.onStatus(({ session }) => sessions.push(session));
		runs.ready();
		runs.ready();

		expect(sessions).toEqual(["ready"]);
	});

	test("a quit with no run makes the session quitting before the exit", async () => {
		const { control: runs, exit } = control({ exitAfterStop: false });
		const sessions: string[] = [];

		exit.mockImplementation(() => {
			sessions.push(runs.status().session);
		});
		await runs.quit("q was pressed");

		expect(sessions).toEqual(["quitting"]);
	});

	test("a quit during a run is quitting while the run stops, and a later ready changes nothing", async () => {
		const { control: runs } = control({ exitAfterStop: false });
		const statuses: Pick<RunStatus, "session" | "phase">[] = [];

		await runs.start();
		runs.onStatus(({ session, phase }) => statuses.push({ session, phase }));
		await runs.quit("q was pressed");
		runs.ready();

		expect(statuses).toEqual([{ session: "quitting", phase: "running" }, { session: "quitting", phase: "stopping" }, { session: "quitting", phase: "idle" }]);
	});

	test("a stop that exits the bridge is quitting, and one that keeps it open stays ready", async () => {
		const exits = control();
		const stays = control({ exitAfterStop: false });

		for (const { control: runs } of [exits, stays]) {
			await runs.start();
			await runs.stop("x was pressed");
		}

		expect(exits.control.status().session).toBe("quitting");
		expect(stays.control.status().session).toBe("ready");
	});

	test("follows the game link as the game drops the client and it connects again", async () => {
		const { control: runs } = control();
		const links: string[] = [];

		runs.onStatus(({ game: link }) => links.push(link));
		await game.dropClient();
		await vi.waitFor(() => expect(links).toEqual(["disconnected", "connected"]));
	});

	test("the game link starts disconnected before the game connects", () => {
		client = new TunerClient();

		expect(control().control.status().game).toBe("disconnected");
	});

	test("names the model call that waits to be made again until the runner clears it, and a clear with none waiting sends nothing", async () => {
		const wait = { reason: "The openai model call failed: Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" };
		const waits: (typeof wait | undefined)[] = [];
		let release = (): void => undefined;
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		const runner: AgentRunner = {
			runTurn: async ({ context }) => {
				context.onModelWait?.(undefined);
				context.onModelWait?.(wait);
				await held;
				context.onModelWait?.(undefined);

				return { ended: true };
			},
		};
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, exitAfterStop: false, providers: readyOpenAi(runner) });

		await runs.applySetup(CHOICE, { save: false });
		await runs.start();
		runs.onStatus(({ modelWait }) => waits.push(modelWait));
		runs.onEvent(TURN_3);
		await vi.waitFor(() => expect(runs.status().modelWait).toEqual(wait));
		release();
		await vi.waitFor(() => expect(runs.status().modelWait).toBeUndefined());
		await runs.stop("x was pressed");

		// The one status before the wait is the turn signal's.
		expect(waits.slice(0, waits.indexOf(wait))).toEqual([undefined]);
	});

	test("names the chosen model and run mode", async () => {
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false });

		await runs.applySetup(CHOICE, { save: false });
		await runs.start();

		expect(runs.status()).toMatchObject({ phase: "running", model: { provider: "openai", id: "model-a", effort: "provider-default", priced: false }, mode: "api-key" });
	});

	test("says whether the applied model has a price", async () => {
		const pricing = { prompt: "0.000003", completion: "0.000015" };
		const facts = (): Promise<FactsResult> => Promise.resolve({ ok: true, facts: { "openai/model-a": { supported_parameters: ["tools"], reasoning: {}, pricing } } });
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, facts });

		await runs.applySetup(CHOICE, { save: false });

		expect(runs.status().model).toMatchObject({ id: "model-a", priced: true });
	});

	test("reports the turn and each model call's spend as they change, and a new run's spend goes on from the session's", async () => {
		answerWithResync({ "SentientSystems_GetState(3)": MINIMAL_STATE, "SentientSystems_EndTurn(3, false)": { ok: true } }, { output: ["[SENTIENTSYSTEMS] AGENT_TURN 3 1"] });

		const statuses: RunStatus[] = [];
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, turnCount: 1, providers: readyOpenAi(endingRunner()), exitAfterStop: false });

		await runs.applySetup(CHOICE, { save: false });
		runs.onStatus((status) => statuses.push(status));
		await runs.start();
		await idle(runs);

		const spent = runs.status().limits.counted.tokensPerSession;

		expect(spent).toBeGreaterThan(0);
		expect(statuses).toContainEqual(expect.objectContaining({ phase: "running", turn: 1, limits: expect.objectContaining({ counted: { turnsPerSession: 0, tokensPerSession: spent, costPerSession: 0 } }) as unknown }));
		expect(runs.status().turn).toBe(1);

		statuses.length = 0;
		answerWithResync({}, {});
		runs.setLimits({ turnsPerSession: 1 }, { save: false });
		await runs.start();

		expect(statuses.at(-1)).toMatchObject({ phase: "running", turn: 1, limits: { counted: { turnsPerSession: 1, tokensPerSession: spent } } });
	});

	test("counts the turns played as turns end, and keeps the count after a stop", async () => {
		const info = vi.spyOn(logger, "info");
		const statuses: RunStatus[] = [];
		const { control: runs } = control({ turnCount: 3 });

		expect(runs.status().limits).toMatchObject({ values: { turnsPerSession: 3 }, counted: { turnsPerSession: 0 }, overrides: [] });

		runs.onStatus((status) => statuses.push(status));
		await runs.start();
		runs.onEvent(onTurn(1));
		await vi.waitFor(() => expect(info).toHaveBeenCalledWith("turn_ended", expect.any(String), { player: 3, turn: 1 }));

		expect(statuses.at(-1)?.limits).toMatchObject({ values: { turnsPerSession: 3 }, counted: { turnsPerSession: 1 } });

		await runs.stop("Ctrl+C was pressed");

		expect(runs.status().limits).toMatchObject({ values: { turnsPerSession: 3 }, counted: { turnsPerSession: 1 } });
	});

	test("reports the spending limits that apply and the overrides, on each change", () => {
		const config = { ...configWithKeys({}), limits: { ...DEFAULT_LIMITS, tokensPerSession: 1000 } };
		const statuses: RunStatus[] = [];
		const { control: runs } = control({ config });

		runs.onStatus((status) => statuses.push(status));
		runs.setLimits({ costPerSession: 5 }, { save: false });
		runs.setLimits({ costPerSession: 0 }, { save: false });
		runs.setLimits({ turnsPerSession: 0 }, { save: false });

		expect(statuses).toHaveLength(1);
		expect(statuses[0]?.limits).toEqual({ values: { turnsPerSession: -1, tokensPerTurn: -1, tokensPerSession: 1000, costPerTurn: -1, costPerSession: 5 }, counted: { turnsPerSession: 0, tokensPerSession: 0, costPerSession: 0 }, overrides: ["costPerSession"] });

		runs.setLimits({ turnsPerSession: 4 }, { save: false });

		expect(statuses.at(-1)?.limits).toMatchObject({ values: { turnsPerSession: 4 }, overrides: ["turnsPerSession", "costPerSession"] });

		runs.useConfigValue("turnsPerSession");
		runs.useConfigValue("costPerSession");

		expect(statuses).toHaveLength(4);
		expect(statuses.at(-1)?.limits).toMatchObject({ values: { turnsPerSession: -1, tokensPerSession: 1000, costPerSession: -1 }, overrides: [] });
	});

	test("stops calling a listener once it is removed", async () => {
		const { control: runs } = control();
		const listener = vi.fn();

		runs.onStatus(listener)();
		await runs.start();

		expect(listener).not.toHaveBeenCalled();
	});

});

describe("applySetup", () => {
	// A bridge that stays open, with a config file that holds model-z, and
	// facts that wait for release, so a test can act during the check.
	function setUp(): { runs: ReturnType<typeof createControl>; context: ControlContext; file: string; release: () => void } {
		let release: () => void = () => undefined;
		const held = new Promise<FactsResult>((resolve) => {
			release = () => resolve({ ok: true, facts: {} });
		});
		const { control: runs, context } = control({ config: pickedConfig(), endTurnOnly: false, exitAfterStop: false, facts: () => held });
		const file = context.started.path;

		fs.writeFileSync(file, "model:\n  provider: openai\n  id: model-z\n");

		return { runs, context, file, release };
	}

	test("checks the choice, then applies it for the next start, which plays it", async () => {
		const { runs, release } = setUp();
		const setups: string[] = [];

		runs.onStatus(({ setup }) => setups.push(setup));

		const applying = runs.applySetup(CHOICE, { save: false });

		expect(runs.status().actions).toMatchObject({ start: { acts: false, reason: "A setup is being checked" }, setup: { acts: false, reason: "A setup is being checked" } });
		expect(await runs.applySetup(CHOICE, { save: false })).toEqual({ ok: false, errors: ["A setup is being checked"], problems: {} });
		release();
		expect(await applying).toEqual({ ok: true });
		expect(setups).toEqual(["checking", "applied"]);
		expect(runs.status()).toMatchObject({ model: { provider: "openai", id: "model-a", effort: "provider-default" }, mode: "api-key" });

		await runs.start();

		expect(runs.status()).toMatchObject({ phase: "running", setup: "applied", model: { effort: "provider-default" } });
	});

	test("logs the model it applies", async () => {
		const info = vi.spyOn(logger, "info");
		const { runs, release } = setUp();

		release();
		await runs.applySetup(CHOICE, { save: false });

		expect(info).toHaveBeenCalledWith("model_chosen", "Agents use openai model-a in API key mode, with provider-default effort", { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default" });
	});

	test("saves the model to the config file only with save", async () => {
		const kept = setUp();

		kept.release();
		await kept.runs.applySetup(CHOICE, { save: false });

		expect(fs.readFileSync(kept.file, "utf8")).toContain("model-z");
		expect(kept.context.started.config.model.effort).toBe("");

		const saved = setUp();

		saved.release();
		await saved.runs.applySetup(CHOICE, { save: true });

		expect(fs.readFileSync(saved.file, "utf8")).toContain("id: model-a");
		expect(saved.context.started.config.model).toMatchObject({ id: "model-a", effort: "provider-default" });
	});

	test("warns when the save fails, and still applies the setup", async () => {
		const warn = vi.spyOn(logger, "warn");
		const { runs, file, release } = setUp();

		fs.rmSync(file);
		release();

		expect(await runs.applySetup(CHOICE, { save: true })).toEqual({ ok: true });
		expect(warn).toHaveBeenCalledWith("model_warning", expect.stringContaining("Couldn't save the model"));
		expect(runs.status().setup).toBe("applied");
	});

	test("refuses a choice that can't play, and changes nothing", async () => {
		const { runs, release } = setUp();

		release();

		expect(await runs.applySetup({ ...CHOICE, id: "model-z" }, { save: true })).toEqual({ ok: false, errors: ["openai lists no model model-z that calls tools"], problems: { id: "openai lists no model model-z that calls tools" } });
		expect(runs.status()).toMatchObject({ setup: "none", model: undefined });
	});

	test("refuses while a run plays, with the reason", async () => {
		const { runs, release } = setUp();

		release();
		await runs.applySetup(CHOICE, { save: false });
		await runs.start();

		expect(await runs.applySetup({ ...CHOICE, effort: "low" }, { save: false })).toEqual({ ok: false, errors: ["A run plays"], problems: {} });
		expect(runs.status().model).toMatchObject({ effort: "provider-default" });
	});

	test("applies nothing when the bridge quits while the setup is checked", async () => {
		const { runs, release } = setUp();
		const applying = runs.applySetup(CHOICE, { save: false });

		await runs.quit("q was pressed");
		release();

		expect(await applying).toEqual({ ok: false, errors: ["The bridge is quitting"], problems: {} });
		expect(runs.status().model).toBeUndefined();
	});
});

describe("setLimits with save", () => {
	test("writes the value to the config file with its comments, as a config value that counts from when it was set", async () => {
		const { control: runs, context } = control({ exitAfterStop: false });
		const file = context.started.path;

		fs.writeFileSync(file, "limits:\n  # Played per session.\n  turnsPerSession: -1\n");
		await runs.start();
		runs.onEvent(onTurn(1));
		await vi.waitFor(() => expect(runs.status().limits.counted.turnsPerSession).toBe(1));

		expect(runs.setLimits({ turnsPerSession: 2 }, { save: true })).toEqual({ ok: true });
		expect(runs.status().limits).toMatchObject({ values: { turnsPerSession: 3 }, overrides: [] });
		expect(fs.readFileSync(file, "utf8")).toBe("limits:\n  # Played per session.\n  turnsPerSession: 2\n");
	});

	test("keeps a value it couldn't save for this session, and warns", () => {
		const warn = vi.spyOn(logger, "warn");
		const { control: runs, context } = control({ exitAfterStop: false });
		const file = context.started.path;

		fs.writeFileSync(file, "limits:\n  costPerSession: -1\n");
		// A folder where the temporary file goes makes the write fail.
		fs.mkdirSync(`${file}.tmp`);

		expect(runs.setLimits({ costPerSession: 3 }, { save: true })).toEqual({ ok: true });
		expect(runs.status().limits).toMatchObject({ values: { costPerSession: 3 }, overrides: ["costPerSession"] });
		expect(warn).toHaveBeenCalledWith("limits_warning", expect.stringMatching(/^Couldn't save the limits to .*, so they hold for this session only: /));
		expect(fs.readFileSync(file, "utf8")).toBe("limits:\n  costPerSession: -1\n");
	});

	test("saves nothing for a refused value", () => {
		const { control: runs, context } = control({ exitAfterStop: false });

		expect(runs.setLimits({ turnsPerSession: 0 }, { save: true })).toMatchObject({ ok: false });
		expect(fs.existsSync(context.started.path)).toBe(false);
	});
});

// The providers of readyOpenAi, with an OpenAI plan sign-in that counts its
// runs, records each keep it is set to, and returns the result once the test
// answers.
function withPlanSignIn(result: SecretResult): { providers: ProviderDef[]; runs: () => number; keeps: boolean[]; answer: () => void } {
	const keeps: boolean[] = [];
	let runs = 0;
	let answer: () => void = () => undefined;
	const answered = new Promise<void>((resolve) => {
		answer = resolve;
	});
	const plan = realProviders().find(({ name }) => name === "openai")?.modes.subscription as CallModeSupport;
	const signIn: SignIn = {
		label: "Continue with ChatGPT",
		run: async () => {
			runs += 1;
			await answered;

			return result;
		},
		setKeep: (keep) => keeps.push(keep),
	};
	const providers = readyOpenAi().map((provider) => provider.name === "openai" ? { ...provider, modes: { ...provider.modes, subscription: { ...plan, signIn } } } : provider);

	return { providers, runs: () => runs, keeps, answer: () => answer() };
}

describe("signIn", () => {
	test("waits in the status until the sign-in ends, and saves no keep answer", async () => {
		const plan = withPlanSignIn({ ok: true, secret: "token" });
		const { control: runs, context } = control({ providers: plan.providers });

		const signingIn = runs.signIn("openai");

		expect(runs.status()).toMatchObject({ signIn: { state: "waiting" }, actions: { "sign-in": { acts: false, reason: "A sign-in is waiting" } } });
		expect(await runs.signIn("openai")).toEqual({ ok: false, errors: ["A sign-in is waiting"] });
		plan.answer();
		expect(await signingIn).toEqual({ ok: true });
		expect(plan.runs()).toBe(1);
		expect(plan.keeps).toEqual([]);
		expect(fs.existsSync(context.started.path)).toBe(false);
		expect(runs.status()).toMatchObject({ signIn: { state: "none" }, actions: { "sign-in": { acts: true } } });
	});

	test("returns the reason a sign-in failed", async () => {
		const plan = withPlanSignIn({ ok: false, error: "The ChatGPT sign-in was cancelled" });
		const { control: runs } = control({ providers: plan.providers });

		plan.answer();
		expect(await runs.signIn("openai")).toEqual({ ok: false, errors: ["The ChatGPT sign-in was cancelled"] });
	});

	test("shows a failed sign-in in the status until the next sign-in, and clears it when that one works", async () => {
		let result: SecretResult = { ok: false, error: "The ChatGPT sign-in was cancelled" };
		const plan = realProviders().find(({ name }) => name === "openai")?.modes.subscription as CallModeSupport;
		const signIn: SignIn = { label: "Continue with ChatGPT", run: () => Promise.resolve(result), setKeep: () => undefined };
		const providers = readyOpenAi().map((provider) => provider.name === "openai" ? { ...provider, modes: { ...provider.modes, subscription: { ...plan, signIn } } } : provider);
		const { control: runs } = control({ providers });

		await runs.signIn("openai");
		expect(runs.status().signIn).toEqual({ state: "failed", provider: "openai", error: "The ChatGPT sign-in was cancelled" });

		result = { ok: true, secret: "token" };

		const again = runs.signIn("openai");

		expect(runs.status().signIn).toEqual({ state: "waiting" });
		await again;
		expect(runs.status().signIn).toEqual({ state: "none" });
	});

	test("logs why a sign-in that ran failed", async () => {
		const warn = vi.spyOn(logger, "warn");
		const plan = withPlanSignIn({ ok: false, error: "The ChatGPT sign-in was cancelled" });
		const { control: runs } = control({ providers: plan.providers });

		plan.answer();
		await runs.signIn("openai");

		expect(warn).toHaveBeenCalledWith("sign_in_failed", "The ChatGPT sign-in was cancelled");
	});

	test("ends a sign-in that throws as a failure, and shows it in the status", async () => {
		const warn = vi.spyOn(logger, "warn");
		const plan = realProviders().find(({ name }) => name === "openai")?.modes.subscription as CallModeSupport;
		const signIn: SignIn = { label: "Continue with ChatGPT", run: () => Promise.reject(new Error("port in use")), setKeep: () => undefined };
		const providers = readyOpenAi().map((provider) => provider.name === "openai" ? { ...provider, modes: { ...provider.modes, subscription: { ...plan, signIn } } } : provider);
		const { control: runs } = control({ providers });

		expect(await runs.signIn("openai")).toEqual({ ok: false, errors: ["The sign-in failed: Error: port in use"] });
		expect(runs.status().signIn).toEqual({ state: "failed", provider: "openai", error: "The sign-in failed: Error: port in use" });
		expect(warn).toHaveBeenCalledWith("sign_in_failed", "The sign-in failed: Error: port in use");
	});

	test("refuses while a run plays, and runs no sign-in", async () => {
		const plan = withPlanSignIn({ ok: true, secret: "token" });
		const { control: runs } = control({ providers: plan.providers, exitAfterStop: false });

		await runs.start();
		expect(await runs.signIn("openai")).toEqual({ ok: false, errors: ["A run plays"] });
		expect(plan.runs()).toBe(0);
	});

	test("refuses a provider with no plan sign-in, or none in the list, before it waits", async () => {
		const { control: runs, context } = control();
		const refused = runs.signIn("google");

		expect(runs.status().signIn).toEqual({ state: "none" });
		expect(await refused).toEqual({ ok: false, errors: ["google has no plan to sign in to"] });
		expect(await control({ providers: [] }).control.signIn("openai")).toEqual({ ok: false, errors: ["openai has no plan to sign in to"] });
		expect(fs.existsSync(context.started.path)).toBe(false);
	});
});

describe("setKeepSignIn", () => {
	test("saves the answer with its comments, and sets the plan's keep with no sign-in", () => {
		const plan = withPlanSignIn({ ok: true, secret: "token" });
		const { control: runs, context } = control({ providers: plan.providers });
		const file = context.started.path;

		fs.writeFileSync(file, "# Asked once.\nkeepPlanSignIn: \"\"\n");
		runs.setKeepSignIn(true);
		expect(fs.readFileSync(file, "utf8")).toBe("# Asked once.\nkeepPlanSignIn: true\n");
		expect(context.started.config.keepPlanSignIn).toBe(true);
		expect(runs.keepSignIn()).toBe(true);

		runs.setKeepSignIn(false);
		expect(fs.readFileSync(file, "utf8")).toBe("# Asked once.\nkeepPlanSignIn: false\n");
		expect(plan.keeps).toEqual([true, false]);
		expect(plan.runs()).toBe(0);
	});

	test("acts while a run plays and while a sign-in waits, since it only moves the tokens", async () => {
		const plan = withPlanSignIn({ ok: true, secret: "token" });
		const { control: runs } = control({ providers: plan.providers, exitAfterStop: false });
		const signingIn = runs.signIn("openai");

		runs.setKeepSignIn(true);
		plan.answer();
		await signingIn;
		await runs.start();
		runs.setKeepSignIn(false);

		expect(plan.keeps).toEqual([true, false]);
	});

	test("warns and still sets the plan's keep for this session when the answer can't be saved", () => {
		const warn = vi.spyOn(logger, "warn");
		const plan = withPlanSignIn({ ok: true, secret: "token" });
		const { control: runs, context } = control({ providers: plan.providers });

		// A folder where the temporary file goes makes the write fail.
		fs.mkdirSync(`${context.started.path}.tmp`);
		runs.setKeepSignIn(true);
		expect(warn).toHaveBeenCalledWith("sign_in_warning", expect.stringMatching(/^Couldn't save whether to keep the plan's sign-in to .*, so the bridge will ask again next time: /));
		expect(context.started.config.keepPlanSignIn).toBe("");
		expect(plan.keeps).toEqual([true]);
	});
});

// The providers given, with each list call of OpenAI's API key mode counted.
function countingLists(given: ProviderDef[]): { providers: ProviderDef[]; lists: () => number } {
	let lists = 0;
	const providers = given.map((provider) => {
		const apiKey = provider.modes["api-key"] as CallModeSupport;

		return provider.name === "openai" ? { ...provider, modes: { ...provider.modes, "api-key": { ...apiKey, listModels: (config: Config) => {
			lists += 1;

			return apiKey.listModels(config);
		} } } } : provider;
	});

	return { providers, lists: () => lists };
}

describe("setupOptions and signInOptions", () => {
	test("list the run modes and providers, and a provider's sign-ins, with the MCP connection too", async () => {
		const { control: runs } = control({ connection: "mcp", endTurnOnly: false });

		expect(runs.setupOptions().find(({ mode }) => mode === "api-key")?.providers).toContainEqual({ name: "openai", ready: { ok: true }, signIn: undefined });
		expect(await runs.signInOptions({ mode: "api-key", provider: "openai" })).toEqual([]);
	});
});

describe("modelOptions", () => {
	test("gives the menu the list that the setup then checks against, so a pick fetches it once", async () => {
		const counted = countingLists(readyOpenAi());
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, providers: counted.providers });

		expect(await runs.modelOptions({ mode: "api-key", provider: "openai" })).toMatchObject({ ok: true, models: [{ id: "model-a" }] });
		expect(await runs.applySetup(CHOICE, { save: false })).toEqual({ ok: true });
		expect(counted.lists()).toBe(1);
	});

	test("reads a list with the MCP connection, where the setup refuses", async () => {
		const { control: runs } = control({ connection: "mcp", endTurnOnly: false });

		expect(await runs.modelOptions({ mode: "api-key", provider: "openai" })).toMatchObject({ ok: true });
	});

	test("fetches again after a sign-in, which may change what the list holds", async () => {
		const plan = withPlanSignIn({ ok: false, error: "The ChatGPT sign-in was cancelled" });
		const counted = countingLists(plan.providers);
		const { control: runs } = control({ providers: counted.providers });

		await runs.modelOptions({ mode: "api-key", provider: "openai" });
		plan.answer();
		await runs.signIn("openai");
		await runs.modelOptions({ mode: "api-key", provider: "openai" });

		expect(counted.lists()).toBe(2);
	});
});

// readyOpenAi, with the real key check for OpenAI's API key mode, so OpenAI
// is ready only with a key.
function keyedOpenAi(): ProviderDef[] {
	const real = realProviders().find(({ name }) => name === "openai")?.modes["api-key"] as CallModeSupport;

	return readyOpenAi().map((provider) => provider.name === "openai" ? { ...provider, modes: { "api-key": { ...provider.modes["api-key"] as CallModeSupport, ready: real.ready } } } : provider);
}

const KEY = "sk-test-0123456789";

describe("apiKey", () => {
	test("gives a held key, a key from the config, or none", () => {
		const { control: runs } = control({ config: configWithKeys({ google: { apiKey: "google-key" } }), endTurnOnly: false });

		expect(runs.apiKey("openai")).toBe("");
		expect(runs.apiKey("google")).toBe("google-key");

		runs.setApiKey("openai", KEY);

		expect(runs.apiKey("openai")).toBe(KEY);
	});
});

describe("savedSetup", () => {
	test("gives the config file's model with no price, blank while none is saved", () => {
		expect(control({ config: pickedConfig(), endTurnOnly: false }).control.savedSetup()).toEqual({ mode: "api-key", provider: "openai", id: "model-a", effort: "" });
		expect(control({ endTurnOnly: false }).control.savedSetup()).toEqual({ mode: "api-key", provider: "", id: "", effort: "" });
	});
});

describe("keepSignIn", () => {
	test("gives the saved answer, and no while it is blank", () => {
		const { control: runs, context } = control({ endTurnOnly: false });

		expect(runs.keepSignIn()).toBe(false);

		context.started.config.keepPlanSignIn = true;

		expect(runs.keepSignIn()).toBe(true);
	});
});

describe("setApiKey", () => {
	test("holds the key, so the provider is ready and its models list, and logs no key", async () => {
		const records: string[] = [];
		const { control: runs, context } = control({ endTurnOnly: false, providers: keyedOpenAi() });

		logger.level = "debug";
		logger.onRecord((record) => records.push(JSON.stringify(record)));

		expect(await runs.modelOptions({ mode: "api-key", provider: "openai" })).toMatchObject({ ok: false, error: expect.stringMatching(/^No API key for openai/) as unknown });
		expect(runs.setApiKey("openai", ` ${KEY} `)).toEqual({ ok: true });
		expect(await runs.modelOptions({ mode: "api-key", provider: "openai" })).toMatchObject({ ok: true });
		expect(context.started.config.providers.openai?.apiKey).toBe(KEY);
		expect(records.some((record) => record.includes("api_key_set"))).toBe(true);
		expect(records.filter((record) => record.includes(KEY))).toEqual([]);
		expect(fs.existsSync(context.started.path)).toBe(false);
	});

	test("drops the kept model lists", async () => {
		const counted = countingLists(readyOpenAi());
		const { control: runs } = control({ endTurnOnly: false, providers: counted.providers });

		await runs.modelOptions({ mode: "api-key", provider: "openai" });
		runs.setApiKey("openai", KEY);
		await runs.modelOptions({ mode: "api-key", provider: "openai" });

		expect(counted.lists()).toBe(2);
	});

	test("writes the key to the config file with its comments once a setup with its provider is saved", async () => {
		const { control: runs, context } = control({ endTurnOnly: false, providers: keyedOpenAi() });
		const file = context.started.path;

		fs.writeFileSync(file, "providers:\n  openai:\n    # From the provider's site.\n    apiKey: \"\"\n");
		runs.setApiKey("openai", KEY);

		expect(await runs.applySetup(CHOICE, { save: false })).toEqual({ ok: true });
		expect(fs.readFileSync(file, "utf8")).not.toContain(KEY);
		expect(await runs.applySetup(CHOICE, { save: true })).toEqual({ ok: true });
		// The key keeps the quotes of the value it replaced.
		expect(fs.readFileSync(file, "utf8")).toContain(`providers:\n  openai:\n    # From the provider's site.\n    apiKey: "${KEY}"\n`);
	});

	test("writes no held key of another provider, and a saved key only once", async () => {
		const { control: runs, context } = control({ endTurnOnly: false, providers: keyedOpenAi() });
		const file = context.started.path;

		fs.writeFileSync(file, "providers: {}\n");
		runs.setApiKey("openai", KEY);
		runs.setApiKey("google", "google-key");
		await runs.applySetup(CHOICE, { save: true });
		expect(fs.readFileSync(file, "utf8")).not.toContain("google-key");

		// A key written by hand after the save stays, as nothing is held now.
		fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(KEY, "hand-written"));
		await runs.applySetup(CHOICE, { save: true });
		expect(fs.readFileSync(file, "utf8")).toContain("apiKey: hand-written");
	});

	test("keeps a key it couldn't save held, warns, and saves it with the next saved setup", async () => {
		const warn = vi.spyOn(logger, "warn");
		const { control: runs, context } = control({ endTurnOnly: false, providers: keyedOpenAi() });
		const file = context.started.path;

		fs.writeFileSync(file, "providers: {}\n");
		runs.setApiKey("openai", KEY);
		// A folder where the temporary file goes makes the write fail.
		fs.mkdirSync(`${file}.tmp`);
		expect(await runs.applySetup(CHOICE, { save: true })).toEqual({ ok: true });
		expect(warn).toHaveBeenCalledWith("api_key_warning", expect.stringMatching(/^Couldn't save the API key for openai to .*, so it holds for this session only: /));
		expect(warn.mock.calls.flat().filter((text) => String(text).includes(KEY))).toEqual([]);

		fs.rmdirSync(`${file}.tmp`);
		await runs.applySetup(CHOICE, { save: true });
		expect(fs.readFileSync(file, "utf8")).toContain(`apiKey: ${KEY}`);
	});

	test("refuses an empty key, and a key while the setup action doesn't act", async () => {
		const { control: runs, context } = control({ endTurnOnly: false, providers: keyedOpenAi(), exitAfterStop: false });

		expect(runs.setApiKey("openai", "  ")).toEqual({ ok: false, errors: ["The API key for openai is empty"] });
		expect(control({ connection: "mcp" }).control.setApiKey("openai", KEY)).toEqual({ ok: false, errors: ["The MCP client plays the turns"] });

		runs.setApiKey("openai", KEY);
		await runs.applySetup(CHOICE, { save: false });
		await runs.start();
		expect(runs.setApiKey("openai", "sk-other")).toEqual({ ok: false, errors: ["A run plays"] });
		expect(context.started.config.providers.openai?.apiKey).toBe(KEY);
	});
});
