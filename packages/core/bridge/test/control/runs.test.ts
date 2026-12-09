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
import { type ControlContext, type RunStatus, createControl } from "../../src/control/runs.js";
import type { CoreEvent } from "../../src/events.js";
import { Logger } from "../../src/log.js";
import type { ChooseIo } from "../../src/model/choose.js";
import type { FactsResult } from "../../src/model/model-facts.js";
import type { CallModeSupport, ProviderDef } from "../../src/model/providers/provider.js";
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

// The real providers, with an OpenAI API key mode that is always ready and
// plays with the runner, the end-turn-only runner if none is given.
function readyOpenAi(runner: AgentRunner = endTurnOnlyRunner()): ProviderDef[] {
	return realProviders().map(({ name, modes }) => ({
		name,
		modes: { "api-key": { ...modes["api-key"] as CallModeSupport, ready: () => ({ ok: true }), runner: () => ({ ok: true, runner }) } },
	}));
}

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
	mcp?: boolean;
	endTurnOnly?: boolean;
	turns?: number;
	choose?: Partial<ChooseIo>;
	exitAfterStop?: boolean;
	ready?: boolean;
}

// A control with no terminal, whose exit is a mock, and that exits after each
// stop unless the options say not to. Its front end is attached unless the
// options say not to. A test can give it a terminal later through its context.
function control({ config = configWithKeys({}), mcp = false, endTurnOnly = true, turns, choose = {}, exitAfterStop = true, ready = true }: Options = {}): { control: ReturnType<typeof createControl>; exit: ReturnType<typeof vi.fn>; context: ControlContext } {
	const exit = vi.fn();
	const context: ControlContext = {
		started: { config, path: path.join(root, "sentient-systems.yaml"), mcp, endTurnOnly, turns },
		client,
		logger,
		knowledge: new Map(),
		memory: (playerID) => path.join(root, `player-${playerID}`),
		choose: { providers: [], facts: () => Promise.resolve({ ok: true, facts: {} }), ...choose },
		exit,
		exitAfterStop,
		now: () => new Date("2026-12-07T12:00:00Z"),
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

// A turn short of --turns plays on.
test("with --end-turn-only, a run ends each turn with force and calls no model", async () => {
	const info = vi.spyOn(logger, "info");
	const { control: runs, exit } = control({ turns: 2 });

	expect(await runs.start()).toBe(true);
	runs.onEvent(TURN_3);

	await vi.waitFor(() => expect(sent()).toContain(`SentientSystems_Stash(${FORCED_END})`));
	expect(info).toHaveBeenCalledWith("end_turn_only", expect.any(String));
	expect(exit).not.toHaveBeenCalled();
});

test("with --mcp, no agent plays", async () => {
	const info = vi.spyOn(logger, "info");
	const { control: runs } = control({ mcp: true });

	expect(await runs.start()).toBe(true);
	runs.onEvent(TURN_3);
	await new Promise((resolve) => setTimeout(resolve, 20));

	expect(sent()).toEqual([]);
	expect(info).toHaveBeenCalledWith("agents_off", expect.any(String), { reason: "mcp" });
});

test("a model the picker chooses plays the turns, and warns that no spending limit is set", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, choose: { providers: readyOpenAi() } });

	expect(await runs.start()).toBe(true);
	runs.onEvent(TURN_3);

	await vi.waitFor(() => expect(sent()).toContain(`SentientSystems_Stash(${FORCED_END})`));
	expect(warn).toHaveBeenCalledWith("spend_warning", expect.stringContaining("No spending limit is set"));
});

test("a model that can't play turns the agents off", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs } = control({ endTurnOnly: false });

	expect(await runs.start()).toBe(true);
	runs.onEvent(TURN_3);
	await new Promise((resolve) => setTimeout(resolve, 20));

	expect(sent()).toEqual([]);
	expect(warn).toHaveBeenCalledWith("agents_off", expect.stringContaining("No model is picked"), { reason: expect.any(String) as string });
});

test("quitting the picker starts no run", async () => {
	const { control: runs } = control({ endTurnOnly: false, choose: { ask: () => Promise.resolve(undefined), providers: readyOpenAi() } });

	expect(await runs.start()).toBe(false);
});

test("a run stops at --turns, once, and reports what it spent", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit } = control({ turns: 1 });

	await runs.start();
	runs.onEvent(TURN_3);
	await stopped(exit);

	expect(runs.status().phase).toBe("idle");
	expect(warn).toHaveBeenCalledWith("stopped", "Stopped the run: The agents played the turn count of 1. The run spent 0 tokens", { reason: "The agents played the turn count of 1", tokens: 0, cost: 0 });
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

	expect(runs.setTurns(2)).toEqual({ ok: true });

	runs.onEvent(onTurn(2));
	await endedTurns(2);

	expect(runs.status().phase).toBe("running");

	runs.onEvent(onTurn(3));
	await stopped(exit);
});

// A count that went on from the first run would stop after turn 3.
test("each start counts the turn count again, and a refused count changes nothing", async () => {
	const info = vi.spyOn(logger, "info");
	const { control: runs } = control({ turns: 2, exitAfterStop: false });

	expect(runs.setTurns(0)).toEqual({ ok: false, errors: ["turns: Write -1 for no limit, or a whole number above 0, with no quotes"] });

	await runs.start();
	runs.onEvent(onTurn(1));
	await vi.waitFor(() => expect(info).toHaveBeenCalledWith("turn_ended", expect.any(String), { player: 3, turn: 1 }));
	runs.onEvent(onTurn(2));
	await idle(runs);
	await runs.start();
	runs.onEvent(onTurn(3));
	await vi.waitFor(() => expect(info).toHaveBeenCalledWith("turn_ended", expect.any(String), { player: 3, turn: 3 }));

	expect(runs.status().phase).toBe("running");

	runs.onEvent(onTurn(4));
	await idle(runs);
});

test("a turn count of -1 plays on", async () => {
	const info = vi.spyOn(logger, "info");
	const { control: runs, exit } = control({ turns: 1 });

	runs.setTurns(-1);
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
	const { control: runs, exit, context } = control({ config: pickedConfig(), endTurnOnly: false, choose: { providers: readyOpenAi(endingRunner()) } });
	const stash = game.onCommand;

	game.onCommand = (stateIndex, lua) => {
		if (lua.includes("SentientSystems_GetState(3)")) {
			expect(runs.setLimits({ tokensPerRun: 1 })).toEqual({ ok: true });
		}

		return stash(stateIndex, lua);
	};

	await runs.start();
	runs.onEvent(TURN_3);
	await stopped(exit);

	expect(warn).toHaveBeenCalledWith("turn_stopped", expect.stringContaining("tokens per run limit of 1"), expect.objectContaining({ limit: "tokensPerRun", stopRun: true }));
	expect(sent()).not.toContain("SentientSystems_Stash(SentientSystems_EndTurn(3, false))");
	expect(context.started.config.limits.tokensPerRun).toBe(-1);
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
	const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, turns: 1, choose: { providers: readyOpenAi(endingRunner()) }, exitAfterStop: false });

	await runs.start();
	await idle(runs);
	answerWithResync({ "SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn: 2 }, "SentientSystems_EndTurn(3, false)": { ok: true } }, { output: ["[SENTIENTSYSTEMS] AGENT_TURN 3 2"] });

	expect(await runs.start()).toBe(true);
	await idle(runs);

	const ends = sent().filter((lua) => lua === "SentientSystems_Stash(SentientSystems_EndTurn(3, false))");
	const spends = warn.mock.calls.filter(([event]) => event === "stopped").map(([, msg]) => msg);

	expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(2);
	expect(ends).toHaveLength(2);
	expect(sent().indexOf("SentientSystems_Resync()", sent().indexOf("SentientSystems_Stash(SentientSystems_EndTurn(3, false))"))).toBeGreaterThan(0);
	expect(spends).toHaveLength(2);
	expect(spends[1]).toBe(spends[0]);
	expect(spends[0]).not.toContain("spent 0 tokens");
});

test("a start while a run plays does nothing", async () => {
	answerWithResync({}, {});

	const { control: runs } = control();

	await runs.start();

	expect(await runs.start()).toBe(true);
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

		expect(phases).toEqual(["setup", "running", "paused", "running"]);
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

		expect(await runs.start()).toBe(true);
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

	expect(await runs.start()).toBe(true);
	expect(warn).toHaveBeenCalledWith("resync_failed", expect.stringContaining("The resync failed in the game"));
});

describe("a start after a stop, in a terminal", () => {
	// Starts and stops a run with the saved model, then starts again in a
	// terminal with the answers given to each question, and returns the titles
	// it asked.
	async function restart(answers: (number | undefined)[]): Promise<{ go: boolean; titles: string[] }> {
		answerWithResync({}, {});

		const titles: string[] = [];
		const { control: runs, context } = control({ config: pickedConfig(), endTurnOnly: false, choose: { providers: readyOpenAi() }, exitAfterStop: false });

		await runs.start();
		await runs.stop("Ctrl+C was pressed");

		context.choose.ask = (title) => {
			titles.push(title);

			return Promise.resolve(answers.shift());
		};

		return { go: await runs.start(), titles };
	}

	test("keeps the model when the person says so", async () => {
		expect(await restart([0])).toEqual({ go: true, titles: ["Model"] });
		expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(2);
	});

	test("asks the picker's questions again for a new model", async () => {
		expect(await restart([1, undefined])).toEqual({ go: false, titles: ["Model", "Run mode"] });
	});

	test("starts no run when the person quits", async () => {
		expect(await restart([undefined])).toEqual({ go: false, titles: ["Model"] });
		expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(1);
	});
});

test("with --end-turn-only, a start after a stop keeps the runner and asks nothing", async () => {
	answerWithResync({}, {});

	const info = vi.spyOn(logger, "info");
	const { control: runs } = control({ exitAfterStop: false });

	await runs.start();
	await runs.stop("Ctrl+C was pressed");

	expect(await runs.start()).toBe(true);
	expect(info.mock.calls.filter(([event]) => event === "end_turn_only")).toHaveLength(1);
	expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(2);
});

test("without a terminal, a start after a stop keeps the model", async () => {
	answerWithResync({}, {});

	const info = vi.spyOn(logger, "info");
	const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, choose: { providers: readyOpenAi() }, exitAfterStop: false });

	await runs.start();
	await runs.stop("Ctrl+C was pressed");

	expect(await runs.start()).toBe(true);
	expect(runs.status().phase).toBe("running");
	expect(info.mock.calls.filter(([event]) => event === "model_chosen")).toHaveLength(1);
});

test("a model that couldn't play is checked again on the next start", async () => {
	answerWithResync({}, {});

	const warn = vi.spyOn(logger, "warn");
	const { control: runs } = control({ endTurnOnly: false });

	await runs.start();
	await runs.stop("Ctrl+C was pressed");
	await runs.start();

	expect(warn.mock.calls.filter(([event]) => event === "agents_off")).toHaveLength(2);
});

describe("actions", () => {
	test("while launching, a call refuses with the reason and only a quit acts", async () => {
		const { control: runs, exit } = control({ ready: false });

		expect(await runs.start()).toBe(true);
		expect(runs.setLimits({ costPerRun: 5 })).toEqual({ ok: false, errors: ["The bridge is starting"] });
		expect(runs.setTurns(3)).toEqual({ ok: false, errors: ["The bridge is starting"] });
		runs.useConfigValue("costPerRun");
		expect(runs.status()).toMatchObject({ phase: "setup", limits: { turns: -1, overrides: [] }, actions: { start: { acts: false, reason: "The bridge is starting" }, quit: { acts: true } } });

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

		expect(runs.setTurns(3)).toEqual({ ok: false, errors: ["The bridge is quitting"] });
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

		expect(actions).toEqual([actionsFor({ session: "ready", phase: "setup", setup: "checking" }), actionsFor({ session: "ready", phase: "running", setup: "applied" }), actionsFor({ session: "ready", phase: "paused", setup: "applied" })]);
	});
});

describe("status", () => {
	test("goes from setup to running, stopping, and idle, with --end-turn-only and no model", async () => {
		const { control: runs } = control();
		const phases: string[] = [];
		const noLimits = { turns: -1, turnsLeft: -1, spending: { tokensPerTurn: -1, tokensPerRun: -1, costPerTurn: -1, costPerRun: -1 }, overrides: [] };

		expect(runs.status()).toEqual({ session: "ready", game: "connected", phase: "setup", setup: "none", actions: actionsFor({ session: "ready", phase: "setup", setup: "none" }), model: undefined, mode: undefined, turn: undefined, spend: { tokens: 0, cost: 0 }, limits: noLimits });

		runs.onStatus(({ phase }) => phases.push(phase));
		await runs.start();
		await runs.stop("Ctrl+C was pressed");

		expect(phases).toEqual(["setup", "running", "stopping", "idle"]);
		expect(runs.status()).toMatchObject({ phase: "idle", model: undefined, mode: "end-turn-only" });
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

	test("names the chosen model and run mode", async () => {
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, choose: { providers: readyOpenAi() } });

		await runs.start();

		expect(runs.status()).toMatchObject({ phase: "running", model: { provider: "openai", id: "model-a", effort: "" }, mode: "api-key" });
	});

	test("reports the turn and each model call's spend as they change, and a new run's spend from zero", async () => {
		answerWithResync({ "SentientSystems_GetState(3)": MINIMAL_STATE, "SentientSystems_EndTurn(3, false)": { ok: true } }, { output: ["[SENTIENTSYSTEMS] AGENT_TURN 3 1"] });

		const statuses: RunStatus[] = [];
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, turns: 1, choose: { providers: readyOpenAi(endingRunner()) }, exitAfterStop: false });

		runs.onStatus((status) => statuses.push(status));
		await runs.start();
		await idle(runs);

		const spent = runs.status().spend;

		expect(spent.tokens).toBeGreaterThan(0);
		expect(statuses).toContainEqual(expect.objectContaining({ phase: "running", turn: 1, spend: spent }));
		expect(runs.status().turn).toBe(1);

		statuses.length = 0;
		answerWithResync({}, {});
		await runs.start();

		expect(statuses.at(-1)).toMatchObject({ phase: "running", turn: 1, spend: { tokens: 0, cost: 0 } });
	});

	test("counts down the turns left as turns end, and shows the whole count again after a stop", async () => {
		const info = vi.spyOn(logger, "info");
		const statuses: RunStatus[] = [];
		const { control: runs } = control({ turns: 3 });

		expect(runs.status().limits).toMatchObject({ turns: 3, turnsLeft: 3, overrides: ["turns"] });

		runs.onStatus((status) => statuses.push(status));
		await runs.start();
		runs.onEvent(onTurn(1));
		await vi.waitFor(() => expect(info).toHaveBeenCalledWith("turn_ended", expect.any(String), { player: 3, turn: 1 }));

		expect(statuses.at(-1)?.limits).toMatchObject({ turns: 3, turnsLeft: 2 });

		await runs.stop("Ctrl+C was pressed");

		expect(runs.status().limits).toMatchObject({ turns: 3, turnsLeft: 3 });
	});

	test("reports the spending limits that apply and the overrides, on each change", () => {
		const config = { ...configWithKeys({}), limits: { ...DEFAULT_LIMITS, tokensPerRun: 1000 } };
		const statuses: RunStatus[] = [];
		const { control: runs } = control({ config });

		runs.onStatus((status) => statuses.push(status));
		runs.setLimits({ costPerRun: 5 });
		runs.setLimits({ costPerRun: 0 });
		runs.setTurns(0);

		expect(statuses).toHaveLength(1);
		expect(statuses[0]?.limits).toEqual({ turns: -1, turnsLeft: -1, spending: { tokensPerTurn: -1, tokensPerRun: 1000, costPerTurn: -1, costPerRun: 5 }, overrides: ["costPerRun"] });

		runs.setTurns(4);

		expect(statuses.at(-1)?.limits).toMatchObject({ turns: 4, turnsLeft: 4, overrides: ["turns", "costPerRun"] });

		runs.useConfigValue("turns");
		runs.useConfigValue("costPerRun");

		expect(statuses).toHaveLength(4);
		expect(statuses.at(-1)?.limits).toEqual({ turns: -1, turnsLeft: -1, spending: { tokensPerTurn: -1, tokensPerRun: 1000, costPerTurn: -1, costPerRun: -1 }, overrides: [] });
	});

	test("stops calling a listener once it is removed", async () => {
		const { control: runs } = control();
		const listener = vi.fn();

		runs.onStatus(listener)();
		await runs.start();

		expect(listener).not.toHaveBeenCalled();
	});

	test("stays idle with --mcp, and when the model can't play", async () => {
		const mcp = control({ mcp: true }).control;
		const off = control({ endTurnOnly: false }).control;

		await mcp.start();
		await off.start();

		expect(mcp.status()).toMatchObject({ phase: "idle", mode: undefined });
		expect(off.status()).toMatchObject({ phase: "idle", model: undefined, mode: undefined });
	});

	test("stays in setup when the person quits the first picker", async () => {
		const { control: runs } = control({ endTurnOnly: false, choose: { ask: () => Promise.resolve(undefined) } });

		await runs.start();

		expect(runs.status().phase).toBe("setup");
	});

	test("a start while the picker asks does nothing", async () => {
		let answer: (row: number | undefined) => void = () => undefined;
		const ask = vi.fn(() => new Promise<number | undefined>((resolve) => {
			answer = resolve;
		}));
		const { control: runs } = control({ endTurnOnly: false, choose: { ask } });
		const first = runs.start();

		expect(await runs.start()).toBe(true);
		answer(undefined);

		expect(await first).toBe(false);
		expect(ask).toHaveBeenCalledOnce();
	});
});

describe("applySetup", () => {
	const CHOICE = { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default" } as const;

	// openai with a ready API key mode that lists model-a, with its efforts,
	// and plays with the end-turn-only runner.
	const listing: ProviderDef[] = [{
		name: "openai",
		modes: { "api-key": { ...readyOpenAi()[0].modes["api-key"] as CallModeSupport, listModels: () => Promise.resolve({ ok: true, models: [{ id: "model-a", name: "model-a", efforts: ["provider-default"] }] }) } },
	}];

	// A bridge that stays open, with a config file that holds model-z, and
	// facts that wait for release, so a test can act during the check.
	function setUp(): { runs: ReturnType<typeof createControl>; context: ControlContext; file: string; release: () => void } {
		let release: () => void = () => undefined;
		const held = new Promise<FactsResult>((resolve) => {
			release = () => resolve({ ok: true, facts: {} });
		});
		const { control: runs, context } = control({ config: pickedConfig(), endTurnOnly: false, exitAfterStop: false, choose: { providers: listing, facts: () => held } });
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
