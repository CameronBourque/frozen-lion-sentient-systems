// Tests: docs/design/core/bridge-window/control/runs.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { modelClientRunner } from "../../src/agents/runners/model-client-runner.js";
import type { ModelWait } from "../../src/agents/loop.js";
import type { AgentRunner } from "../../src/agents/runners/shared.js";
import type { Config } from "../../src/config.js";
import { actionsFor } from "../../src/control/actions.js";
import type { StartMcp } from "../../src/control/mcp-server.js";
import { type ControlContext, createControl } from "../../src/control/control.js";
import type { Connection, SessionStatus } from "../../src/control/session-store.js";
import type { CoreEvent } from "../../src/events.js";
import { GameClient } from "../../src/game/client.js";
import { Logger } from "../../src/log.js";
import { settingsStore } from "../../src/settings.js";
import type { FactsResult } from "../../src/model/model-facts.js";
import type { ProviderDef } from "../../src/model/providers/provider.js";
import { answerStash } from "../mcp/tools.js";
import { configWithKeys } from "../model/fake-providers.js";
import { type StreamResult, reply, replying } from "../model/mock-model.js";
import { MINIMAL_STATE } from "../state/minimal-state.js";
import { type CommandResult, type FakeGame, startGame } from "../tuner/fake-game.js";
import { ended } from "../../src/control/commands/command.js";
import { fakeMcp } from "./fake-mcp.js";
import { CHOICE, NO_FACTS, pickedConfig, readyOpenAi } from "./fake-setup.js";
import { memoryAt } from "../memory/memory-at.js";

const TURN_3: CoreEvent = { type: "turn", playerId: 3, turn: 1, again: 0 };
const FORCED_END = "SentientSystems_EndTurn(3, true)";

let game: FakeGame;
let client: GameClient;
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

// Exits after each stop and starts on the built-in agent, unless told not to.
function control(options: Options = {}): { control: ReturnType<typeof createControl>; exit: ReturnType<typeof vi.fn>; context: ControlContext } {
	const { config: given = configWithKeys({}), connection = "agent", endTurnOnly = true, turnCount, providers = readyOpenAi(), facts = NO_FACTS, exitAfterStop = true, ready = true, startMcp = fakeMcp().startMcp } = options;
	const config = turnCount === undefined ? given : { ...given, limits: { ...given.limits, turnsPerSession: turnCount } };
	const exit = vi.fn();
	const file = path.join(root, "sentient-systems.yaml");
	const context: ControlContext = {
		started: { settings: settingsStore(config, file, () => undefined), endTurnOnly },
		client,
		logger,
		knowledge: new Map(),
		memory: memoryAt((playerID) => path.join(root, `player-${playerID}`)),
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

	await ended(runs.call("start", {}));
	runs.onEvent(TURN_3);

	await vi.waitFor(() => expect(sent()).toContain(`SentientSystems_Stash(${FORCED_END})`));
	expect(info).toHaveBeenCalledWith("end_turn_only", expect.any(String));
	expect(exit).not.toHaveBeenCalled();
});

test("with the MCP connection, a start plays no agent, also with --end-turn-only", async () => {
	const { control: runs } = control({ connection: "mcp" });

	await ended(runs.call("start", {}));
	runs.onEvent(TURN_3);
	await new Promise((resolve) => setTimeout(resolve, 20));

	expect(sent()).toEqual([]);
	expect(runs.status()).toMatchObject({ phase: "idle", actions: { start: { acts: false, reason: "The MCP client plays the turns" } } });
});

test("an applied setup plays the turns, and warns that no spending limit is set", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false });

	await runs.call("setup", CHOICE);
	await ended(runs.call("start", {}));
	runs.onEvent(TURN_3);

	await vi.waitFor(() => expect(sent()).toContain(`SentientSystems_Stash(${FORCED_END})`));
	expect(warn).toHaveBeenCalledWith("spend_warning", expect.stringContaining("No spending limit is set"));
});

test("a start with no setup applied plays nothing", async () => {
	const { control: runs } = control({ endTurnOnly: false });

	await ended(runs.call("start", {}));
	runs.onEvent(TURN_3);
	await new Promise((resolve) => setTimeout(resolve, 20));

	expect(sent()).toEqual([]);
	expect(runs.status()).toMatchObject({ phase: "idle", setup: "none", actions: { start: { acts: false, reason: "No setup is applied" } } });
});

test("a run stops at the config file's turn count, once, and reports what it spent", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit } = control({ turnCount: 1 });

	await ended(runs.call("start", {}));
	runs.onEvent(TURN_3);
	await stopped(exit);

	expect(runs.status().phase).toBe("idle");
	expect(warn).toHaveBeenCalledWith("stopped", "Stopped the run: The session played its turn count of 1. The run spent 0 tokens", { reason: "The session played its turn count of 1", tokens: 0, cost: 0 });
});

// The next turn signal names this game turn.
function onTurn(turn: number): CoreEvent {
	answerStash(game, { "SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn }, [FORCED_END]: { ok: true } });

	return { type: "turn", playerId: 3, turn, again: 0 };
}

// A count from the run's start would stop after the second turn.
test("a turn count set during a run counts from there", async () => {
	const info = vi.spyOn(logger, "info");
	const { control: runs, exit } = control();
	const endedTurns = (count: number): Promise<void> => vi.waitFor(() => expect(info.mock.calls.filter(([event]) => event === "turn_ended")).toHaveLength(count));

	await ended(runs.call("start", {}));
	runs.onEvent(TURN_3);
	await endedTurns(1);

	expect(await runs.call("limits", { turnsPerSession: 2 })).toEqual({ ok: true });

	runs.onEvent(onTurn(2));
	await endedTurns(2);

	expect(runs.status().phase).toBe("running");

	runs.onEvent(onTurn(3));
	await stopped(exit);
});

// A count from each start would let the second start play two more turns.
test("the turn count goes on across runs, a start at it refuses, and a refused count changes nothing", async () => {
	const { control: runs } = control({ turnCount: 2, exitAfterStop: false });

	expect(await runs.call("limits", { turnsPerSession: 0 })).toEqual({ ok: false, errors: ["limits.turnsPerSession: Write -1 for no limit, or a whole number above 0, with no quotes"] });

	await ended(runs.call("start", {}));
	runs.onEvent(onTurn(1));
	await vi.waitFor(() => expect(runs.status().limits.counted.turnsPerSession).toBe(1));
	runs.onEvent(onTurn(2));
	await idle(runs);
	await ended(runs.call("start", {}));

	expect(runs.status()).toMatchObject({ phase: "idle", actions: { start: { acts: false, reason: "The session played its turn count of 2" } } });
	expect(await runs.call("limits", { turnsPerSession: 1 })).toEqual({ ok: true });
	expect(runs.status().limits).toMatchObject({ values: { turnsPerSession: 3 }, counted: { turnsPerSession: 2 } });

	await ended(runs.call("start", {}));
	runs.onEvent(onTurn(3));
	await idle(runs);

	expect(runs.status().limits.counted.turnsPerSession).toBe(3);
});

test("a turn count of -1 plays on", async () => {
	const info = vi.spyOn(logger, "info");
	const { control: runs, exit } = control({ turnCount: 1 });

	await runs.call("limits", { turnsPerSession: -1 });
	await ended(runs.call("start", {}));
	runs.onEvent(TURN_3);
	await vi.waitFor(() => expect(info).toHaveBeenCalledWith("turn_ended", expect.any(String), expect.anything()));

	expect(exit).not.toHaveBeenCalled();
});

test("a stop while the run stops does nothing more", async () => {
	const { control: runs, exit } = control();

	await ended(runs.call("start", {}));
	await Promise.all([ended(runs.call("stop", { reason: "Ctrl+C was pressed" })), ended(runs.call("stop", { reason: "Ctrl+C was pressed" }))]);

	expect(exit).toHaveBeenCalledOnce();
});

test("a run stops when a turn stops it", async () => {
	answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE, [FORCED_END]: { ok: false, reason: "A diplomacy session is open." } });

	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit } = control();

	await ended(runs.call("start", {}));
	runs.onEvent(TURN_3);
	await stopped(exit);

	expect(warn).toHaveBeenCalledWith("stopped", expect.stringContaining("A turn stopped the run"), expect.anything());
});

// The limit is set before the turn's first model call.
test("a spending limit set during a run stops it at the next model call, and writes no config file", async () => {
	answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE, "SentientSystems_EndTurn(3, false)": { ok: true } });

	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit, context } = control({ config: pickedConfig(), endTurnOnly: false, providers: readyOpenAi(endingRunner()) });
	const stash = game.onCommand;

	await runs.call("setup", CHOICE);

	game.onCommand = (stateIndex, lua) => {
		if (lua.includes("SentientSystems_GetState(3)")) {
			void runs.call("limits", { tokensPerSession: 1 }).then((reply) => expect(reply).toEqual({ ok: true }));
		}

		return stash(stateIndex, lua);
	};

	await ended(runs.call("start", {}));
	runs.onEvent(TURN_3);
	await stopped(exit);

	expect(warn).toHaveBeenCalledWith("turn_stopped", expect.stringContaining("token limit of 1"), expect.objectContaining({ limit: "tokensPerSession", stopRun: true }));
	expect(sent()).not.toContain("SentientSystems_Stash(SentientSystems_EndTurn(3, false))");
	expect(context.started.settings.config.limits.tokensPerSession).toBe(-1);
	expect(fs.existsSync(context.started.settings.path)).toBe(false);
});

test("a run stops when the game is over", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit } = control();

	await ended(runs.call("start", {}));
	runs.onEvent({ type: "game_over", turn: 91, victory: "VICTORY_CULTURE", winners: [3] });
	await stopped(exit);

	expect(warn).toHaveBeenCalledWith("stopped", expect.stringContaining("The game ended with VICTORY_CULTURE"), expect.anything());
});

test("a run that starts after every agent was defeated stops at once", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs } = control({ exitAfterStop: false });

	answerWithResync({}, { output: ["[SENTIENTSYSTEMS] NO_AGENTS_LEFT 40"] });
	await ended(runs.call("start", {}));
	await idle(runs);

	expect(warn).toHaveBeenCalledWith("stopped", expect.stringContaining("Every agent was defeated"), expect.anything());
});

const GAME_EXIT: CoreEvent = { type: "game_exit", turn: 1 };

test("a bridge that exits after its stop stops the run and exits when the player exits to the main menu", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs, exit } = control();

	await ended(runs.call("start", {}));
	runs.onEvent(TURN_3);
	await vi.waitFor(() => expect(sent()).toContain(`SentientSystems_Stash(${FORCED_END})`));
	runs.onEvent(GAME_EXIT);
	await stopped(exit);

	expect(warn).toHaveBeenCalledWith("stopped", "Stopped the run: The player exited to the main menu. The run spent 0 tokens", expect.anything());
});

// The player may load another game, and the run plays its turns.
test("a bridge that stays open keeps the run when the player exits to the main menu", async () => {
	const { control: runs, exit } = control({ exitAfterStop: false });

	await ended(runs.call("start", {}));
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
	await ended(runs.call("stop", { reason: "x was pressed" }));

	expect(exit).not.toHaveBeenCalled();

	await ended(runs.call("quit", { reason: "q was pressed" }));

	expect(exit).toHaveBeenCalledOnce();
	expect(warn).not.toHaveBeenCalledWith("stopped", expect.any(String), expect.anything());
	expect(sent()).toEqual([]);
});

test("in a terminal, a stop keeps the bridge open, and a quit stops the run and exits once", async () => {
	const { control: runs, exit } = control({ exitAfterStop: false });

	await ended(runs.call("start", {}));
	await ended(runs.call("stop", { reason: "x was pressed" }));

	expect(runs.status().phase).toBe("idle");
	expect(exit).not.toHaveBeenCalled();

	await ended(runs.call("start", {}));
	await Promise.all([ended(runs.call("quit", { reason: "q was pressed" })), ended(runs.call("quit", { reason: "q was pressed" }))]);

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

	await ended(runs.call("start", {}));
	await ended(runs.call("quit", { reason: "q was pressed" }));

	expect(phases).toEqual(["stopping"]);
});

test("a quit while a stop is in progress exits before the run goes idle", async () => {
	const { control: runs, exit } = control({ exitAfterStop: false });
	const phases = phasesAtExit(runs, exit);

	await ended(runs.call("start", {}));

	const stopping = ended(runs.call("stop", { reason: "x was pressed" }));

	await ended(runs.call("quit", { reason: "Ctrl+C was pressed" }));
	await stopping;

	expect(phases).toEqual(["stopping"]);
});

test("a stop with exitAfterStop exits before the run goes idle", async () => {
	const { control: runs, exit } = control();
	const phases = phasesAtExit(runs, exit);

	await ended(runs.call("start", {}));
	await ended(runs.call("stop", { reason: "Ctrl+C was pressed" }));

	expect(phases).toEqual(["stopping"]);
});

test("a stop called while the run stops is refused, and the first resolves once the run has stopped", async () => {
	const { control: runs } = control({ exitAfterStop: false });

	await ended(runs.call("start", {}));

	const first = ended(runs.call("stop", { reason: "x was pressed" }));

	expect(runs.status().phase).toBe("stopping");

	expect(await runs.call("stop", { reason: "q was pressed" })).toEqual({ ok: false, errors: ["The run is stopping"] });

	await first;
	expect(runs.status().phase).toBe("idle");
});

// The game goes on to turn 2 while no run plays, as an AI's turn would.
test("a start after a stop plays a new run from the resync's turn, with its own spend", async () => {
	answerWithResync({ "SentientSystems_GetState(3)": MINIMAL_STATE, "SentientSystems_EndTurn(3, false)": { ok: true } }, { output: ["[SENTIENTSYSTEMS] AGENT_TURN 3 1"] });

	const warn = vi.spyOn(logger, "warn");
	const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, turnCount: 1, providers: readyOpenAi(endingRunner()), exitAfterStop: false });

	await runs.call("setup", CHOICE);
	await ended(runs.call("start", {}));
	await idle(runs);
	answerWithResync({ "SentientSystems_GetState(3)": { ...MINIMAL_STATE, turn: 2 }, "SentientSystems_EndTurn(3, false)": { ok: true } }, { output: ["[SENTIENTSYSTEMS] AGENT_TURN 3 2"] });
	// The first run reached the turn count, so the second plays one more.
	await runs.call("limits", { turnsPerSession: 1 });

	await ended(runs.call("start", {}));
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

	await ended(runs.call("start", {}));

	await ended(runs.call("start", {}));
	expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(1);
});

describe("pause", () => {
	const FORCED_STASH = `SentientSystems_Stash(${FORCED_END})`;

	// Gives the turn time to move on, if the pause doesn't hold it.
	const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

	test("holds the run's turn until the resume, and logs both", async () => {
		const info = vi.spyOn(logger, "info");
		const { control: runs } = control({ exitAfterStop: false });

		await ended(runs.call("start", {}));
		void runs.call("pause", {});
		runs.onEvent(TURN_3);
		await settle();

		expect(runs.status().phase).toBe("paused");
		expect(sent()).not.toContain(FORCED_STASH);

		void runs.call("resume", {});

		await vi.waitFor(() => expect(sent()).toContain(FORCED_STASH));
		expect(runs.status().phase).toBe("running");
		expect(info).toHaveBeenCalledWith("paused", expect.any(String));
		expect(info).toHaveBeenCalledWith("resumed", expect.any(String));
	});

	test("does nothing with no run, and a repeat pause or resume changes nothing", async () => {
		const { control: runs } = control({ exitAfterStop: false });
		const phases: string[] = [];

		runs.onStatus(({ phase }) => phases.push(phase));
		void runs.call("pause", {});
		void runs.call("resume", {});
		await ended(runs.call("start", {}));
		void runs.call("resume", {});
		void runs.call("pause", {});
		void runs.call("pause", {});
		void runs.call("resume", {});
		void runs.call("resume", {});

		expect(phases).toEqual(["running", "paused", "running"]);
	});

	test("a stop while paused cancels the held turn, and the next run plays unpaused", async () => {
		const { control: runs } = control({ exitAfterStop: false });

		await ended(runs.call("start", {}));
		void runs.call("pause", {});
		runs.onEvent(TURN_3);
		void runs.call("pause", {});
		await ended(runs.call("stop", { reason: "x was pressed" }));

		expect(runs.status().phase).toBe("idle");
		expect(sent()).not.toContain(FORCED_STASH);
		void runs.call("pause", {});
		expect(runs.status().phase).toBe("idle");

		await ended(runs.call("start", {}));
		runs.onEvent(TURN_3);

		await vi.waitFor(() => expect(sent()).toContain(FORCED_STASH));
		expect(runs.status().phase).toBe("running");
	});

	test("a start while paused does nothing", async () => {
		answerWithResync({}, {});

		const { control: runs } = control({ exitAfterStop: false });

		await ended(runs.call("start", {}));
		void runs.call("pause", {});

		await ended(runs.call("start", {}));
		expect(runs.status().phase).toBe("paused");
		expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(1);
	});
});

describe("seat claim", () => {
	const CLAIM = "SentientSystems_SetSeatClaim(true)";
	const CLEAR = "SentientSystems_SetSeatClaim(false)";

	// Answers the call that clears the claim with the result given.
	const answerClear = (result: CommandResult): void => {
		game.onCommand = (_stateIndex, lua) => lua === CLEAR ? result : {};
	};

	test("a start claims the seat before the resync, and a stop clears it before the run goes idle", async () => {
		const { control: runs } = control({ exitAfterStop: false });

		expect(runs.isRunOn()).toBe(false);
		await ended(runs.call("start", {}));
		expect(sent()).toEqual([CLAIM, "SentientSystems_Resync()"]);
		expect(runs.isRunOn()).toBe(true);

		await ended(runs.call("stop", { reason: "x was pressed" }));
		expect(sent()).toEqual([CLAIM, "SentientSystems_Resync()", CLEAR]);
		expect(runs.isRunOn()).toBe(false);
	});

	// Another request could open behind the one that it closes.
	test("a stop clears the claim before it closes the leader screens that wait", async () => {
		const CLOSE = "SentientSystems_CloseSessions(3)";
		const { control: runs } = control({ exitAfterStop: false });

		await ended(runs.call("start", {}));
		runs.onEvent({ type: "session", playerId: 3 });
		await ended(runs.call("stop", { reason: "x was pressed" }));

		const order = sent().filter((lua) => lua === CLEAR || lua.includes(CLOSE)).map((lua) => lua === CLEAR ? "clear" : "close");

		expect(order).toEqual(["clear", "close"]);
	});

	test("a pause keeps the claim", async () => {
		const { control: runs } = control({ exitAfterStop: false });

		await ended(runs.call("start", {}));
		void runs.call("pause", {});

		expect(runs.isRunOn()).toBe(true);
		expect(sent()).not.toContain(CLEAR);
	});

	test("a quit clears the claim before the bridge exits", async () => {
		const { control: runs, exit } = control({ exitAfterStop: false });

		exit.mockImplementation(() => expect(sent()).toContain(CLEAR));
		await ended(runs.call("start", {}));
		await ended(runs.call("quit", { reason: "q was pressed" }));

		expect(exit).toHaveBeenCalledOnce();
	});

	test("a claim that can't be cleared warns, and the run still stops", async () => {
		answerClear({ luaError: "boom" });

		const warn = vi.spyOn(logger, "warn");
		const { control: runs } = control({ exitAfterStop: false });

		await ended(runs.call("start", {}));
		await ended(runs.call("stop", { reason: "x was pressed" }));

		expect(warn).toHaveBeenCalledWith("seat_claim_failed", expect.stringContaining("failed in the game: boom"));
		expect(runs.status().phase).toBe("idle");
	});

	test("a stop at the main menu warns about no claim", async () => {
		const warn = vi.spyOn(logger, "warn");
		const { control: runs } = control({ exitAfterStop: false });

		await ended(runs.call("start", {}));
		game.states = [{ index: 0, name: "Main State" }];
		client.forgetStates();
		await ended(runs.call("stop", { reason: "x was pressed" }));

		expect(warn).not.toHaveBeenCalledWith("seat_claim_failed", expect.anything());
		expect(runs.status().phase).toBe("idle");
	});

	test("a stop with no connection sends nothing", async () => {
		client = new GameClient();

		const { control: runs } = control({ exitAfterStop: false });

		await ended(runs.call("start", {}));
		await ended(runs.call("stop", { reason: "x was pressed" }));

		expect(sent()).toEqual([]);
		expect(runs.status().phase).toBe("idle");
	});
});

test("a start before the game connects leaves the resync to the connect", async () => {
	client = new GameClient();

	const { control: runs } = control();

	await ended(runs.call("start", {}));

	expect(sent()).toEqual([]);
});

test("a resync that fails warns, and the run goes on", async () => {
	answerWithResync({}, { luaError: "boom" });

	const warn = vi.spyOn(logger, "warn");
	const { control: runs } = control();

	await ended(runs.call("start", {}));
	expect(warn).toHaveBeenCalledWith("resync_failed", expect.stringContaining("The resync failed in the game"));
});

test("with --end-turn-only, a start after a stop keeps the runner and asks nothing", async () => {
	answerWithResync({}, {});

	const info = vi.spyOn(logger, "info");
	const { control: runs } = control({ exitAfterStop: false });

	await ended(runs.call("start", {}));
	await ended(runs.call("stop", { reason: "Ctrl+C was pressed" }));

	await ended(runs.call("start", {}));
	expect(info.mock.calls.filter(([event]) => event === "end_turn_only")).toHaveLength(1);
	expect(sent().filter((lua) => lua === "SentientSystems_Resync()")).toHaveLength(2);
});

test("a start after a stop plays the applied setup again", async () => {
	answerWithResync({}, {});

	const info = vi.spyOn(logger, "info");
	const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, exitAfterStop: false });

	await runs.call("setup", CHOICE);
	await ended(runs.call("start", {}));
	await ended(runs.call("stop", { reason: "Ctrl+C was pressed" }));

	await ended(runs.call("start", {}));
	expect(runs.status().phase).toBe("running");
	expect(info.mock.calls.filter(([event]) => event === "model_chosen")).toHaveLength(1);
});

describe("actions", () => {
	test("while launching, a call refuses with the reason and only a quit acts", async () => {
		const { control: runs, exit } = control({ ready: false });

		await ended(runs.call("start", {}));
		expect(await runs.call("limits", { costPerSession: 5 })).toEqual({ ok: false, errors: ["The bridge is starting"] });
		expect(await runs.call("limits", { turnsPerSession: 3 })).toEqual({ ok: false, errors: ["The bridge is starting"] });
		await runs.call("use-config-value", { name: "costPerSession" });
		expect(runs.status()).toMatchObject({ phase: "idle", limits: { values: { turnsPerSession: -1 }, overrides: [] }, actions: { start: { acts: false, reason: "The bridge is starting" }, quit: { acts: true } } });

		await ended(runs.call("quit", { reason: "The control API couldn't start" }));

		expect(exit).toHaveBeenCalledOnce();
	});

	test("while quitting, a call is refused, a second quit too", async () => {
		const { control: runs, exit } = control({ exitAfterStop: false });
		let release: () => void = () => undefined;
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});

		exit.mockReturnValue(held);
		await ended(runs.call("start", {}));

		const first = ended(runs.call("quit", { reason: "q was pressed" }));

		expect(await runs.call("quit", { reason: "Ctrl+C was pressed" })).toEqual({ ok: false, errors: ["The bridge is quitting"] });
		expect(await runs.call("limits", { turnsPerSession: 3 })).toEqual({ ok: false, errors: ["The bridge is quitting"] });
		expect(runs.status().actions.quit).toEqual({ acts: false, reason: "The bridge is quitting" });

		await vi.waitFor(() => expect(exit).toHaveBeenCalledOnce());
		release();
		await first;
		expect(await runs.call("pause", {})).toEqual({ ok: false, errors: ["The bridge is quitting"] });
		await ended(runs.call("stop", { reason: "x was pressed" }));

		expect(exit).toHaveBeenCalledOnce();
		expect(runs.status().phase).toBe("idle");
	});

	test("a quit while a stop that exits the bridge is in progress is refused, and the stop exits once", async () => {
		const { control: runs, exit } = control();

		await ended(runs.call("start", {}));

		const stopping = ended(runs.call("stop", { reason: "x was pressed" }));

		expect(await runs.call("quit", { reason: "q was pressed" })).toEqual({ ok: false, errors: ["The bridge is quitting"] });
		await stopping;
		expect(exit).toHaveBeenCalledOnce();
	});

	test("the status lists the actions on each change", async () => {
		const { control: runs } = control({ exitAfterStop: false });
		const actions: SessionStatus["actions"][] = [];

		runs.onStatus((status) => actions.push(status.actions));
		await ended(runs.call("start", {}));
		void runs.call("pause", {});

		expect(actions).toEqual([actionsFor({ session: "ready", connection: "agent", phase: "running", setup: "applied", signIn: { state: "none" } }), actionsFor({ session: "ready", connection: "agent", phase: "paused", setup: "applied", signIn: { state: "none" } })]);
	});
});

describe("MCP server", () => {
	test("closes before the bridge exits", async () => {
		const { startMcp, close } = fakeMcp();
		const { control: runs, exit } = control({ connection: "mcp", startMcp });

		await vi.waitFor(() => expect(runs.status().mcpServer.state).toBe("serving"));
		exit.mockImplementation(() => expect(close).toHaveBeenCalledOnce());
		await ended(runs.call("quit", { reason: "q was pressed" }));

		expect(exit).toHaveBeenCalledOnce();
	});
});

describe("status", () => {
	test("goes from idle to running, stopping, and idle, with --end-turn-only applied from the start", async () => {
		const { control: runs } = control();
		const phases: string[] = [];
		const noLimits = { values: { turnsPerSession: -1, tokensPerTurn: -1, tokensPerSession: -1, costPerTurn: -1, costPerSession: -1 }, counted: { turnsPerSession: 0, tokensPerSession: 0, costPerSession: 0 }, overrides: [] };

		const actions = actionsFor({ session: "ready", connection: "agent", phase: "idle", setup: "applied", signIn: { state: "none" } });

		const links = { game: "connected", modelWaits: [] };

		expect(runs.status()).toEqual({ session: "ready", ...links, connection: "agent", mcpServer: { state: "off" }, phase: "idle", setup: "applied", signIn: { state: "none" }, actions, model: undefined, mode: "end-turn-only", turn: undefined, limits: noLimits, logLevel: "error" });

		runs.onStatus(({ phase }) => phases.push(phase));
		await ended(runs.call("start", {}));
		await ended(runs.call("stop", { reason: "Ctrl+C was pressed" }));

		expect(phases).toEqual(["running", "stopping", "idle"]);
		expect(runs.status()).toMatchObject({ phase: "idle", model: undefined, mode: "end-turn-only" });
	});

	test("names the noisiest level the logger writes", () => {
		const { control: runs } = control();

		logger.level = "info";

		expect(runs.status().logLevel).toBe("info");
	});

	test("a quit with no run makes the session quitting before the exit", async () => {
		const { control: runs, exit } = control({ exitAfterStop: false });
		const sessions: string[] = [];

		exit.mockImplementation(() => {
			sessions.push(runs.status().session);
		});
		await ended(runs.call("quit", { reason: "q was pressed" }));

		expect(sessions).toEqual(["quitting"]);
	});

	test("a quit during a run is quitting while the run stops, and a later ready changes nothing", async () => {
		const { control: runs } = control({ exitAfterStop: false });
		const statuses: Pick<SessionStatus, "session" | "phase">[] = [];

		await ended(runs.call("start", {}));
		runs.onStatus(({ session, phase }) => statuses.push({ session, phase }));
		await ended(runs.call("quit", { reason: "q was pressed" }));
		runs.ready();

		expect(statuses).toEqual([{ session: "quitting", phase: "running" }, { session: "quitting", phase: "stopping" }, { session: "quitting", phase: "idle" }]);
	});

	test("a stop that exits the bridge is quitting, and one that keeps it open stays ready", async () => {
		const exits = control();
		const stays = control({ exitAfterStop: false });

		for (const { control: runs } of [exits, stays]) {
			await ended(runs.call("start", {}));
			await ended(runs.call("stop", { reason: "x was pressed" }));
		}

		expect(exits.control.status().session).toBe("quitting");
		expect(stays.control.status().session).toBe("ready");
	});

	test("keeps each agent's model wait until its own runner clears it, in the order of the players", async () => {
		const waitOf = (player: number): ModelWait => ({ player, playerName: undefined, reason: "The openai model call failed: Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" });
		const releases = new Map<number, () => void>();
		const runner: AgentRunner = {
			runTurn: async ({ agent: { playerID }, context }) => {
				context.onModelWait?.(playerID, undefined);

				// Player 4's calls all answer.
				if (playerID !== 4) {
					context.onModelWait?.(playerID, waitOf(playerID));
					await new Promise<void>((resolve) => {
						releases.set(playerID, resolve);
					});
					context.onModelWait?.(playerID, undefined);
				}

				return { ended: true };
			},
		};
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, exitAfterStop: false, providers: readyOpenAi(runner) });
		const waiting = (): number[] => runs.status().modelWaits.map(({ player }) => player);

		answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE, "SentientSystems_GetState(4)": MINIMAL_STATE, "SentientSystems_GetState(5)": MINIMAL_STATE });
		await runs.call("setup", CHOICE);
		await ended(runs.call("start", {}));
		runs.onEvent({ ...TURN_3, playerId: 5 });
		await vi.waitFor(() => expect(runs.status().modelWaits).toEqual([waitOf(5)]));
		runs.onEvent(TURN_3);
		await vi.waitFor(() => expect(runs.status().modelWaits).toEqual([waitOf(3), waitOf(5)]));

		const statuses: SessionStatus[] = [];

		runs.onStatus((status) => statuses.push(status));
		runs.onEvent({ ...TURN_3, playerId: 4 });
		await vi.waitFor(() => expect(runs.status().limits.counted.turnsPerSession).toBe(1));
		expect(statuses.every(({ modelWaits }) => modelWaits === statuses[0].modelWaits)).toBe(true);
		expect(waiting()).toEqual([3, 5]);

		releases.get(3)?.();
		await vi.waitFor(() => expect(waiting()).toEqual([5]));
		releases.get(5)?.();
		await vi.waitFor(() => expect(waiting()).toEqual([]));
		await ended(runs.call("stop", { reason: "x was pressed" }));
	});

	test("names the chosen model and run mode", async () => {
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false });

		await runs.call("setup", CHOICE);
		await ended(runs.call("start", {}));

		expect(runs.status()).toMatchObject({ phase: "running", model: { provider: "openai", id: "model-a", effort: "provider-default", priced: false }, mode: "api-key" });
	});

	test("says whether the applied model has a price", async () => {
		const pricing = { prompt: "0.000003", completion: "0.000015" };
		const facts = (): Promise<FactsResult> => Promise.resolve({ ok: true, facts: { "openai/model-a": { supported_parameters: ["tools"], reasoning: {}, pricing } } });
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, facts });

		await runs.call("setup", CHOICE);

		expect(runs.status().model).toMatchObject({ id: "model-a", priced: true });
	});

	test("reports the turn and each model call's spend as they change, and a new run's spend goes on from the session's", async () => {
		answerWithResync({ "SentientSystems_GetState(3)": MINIMAL_STATE, "SentientSystems_EndTurn(3, false)": { ok: true } }, { output: ["[SENTIENTSYSTEMS] AGENT_TURN 3 1"] });

		const statuses: SessionStatus[] = [];
		const { control: runs } = control({ config: pickedConfig(), endTurnOnly: false, turnCount: 1, providers: readyOpenAi(endingRunner()), exitAfterStop: false });

		await runs.call("setup", CHOICE);
		runs.onStatus((status) => statuses.push(status));
		await ended(runs.call("start", {}));
		await idle(runs);

		const spent = runs.status().limits.counted.tokensPerSession;

		expect(spent).toBeGreaterThan(0);
		expect(statuses).toContainEqual(expect.objectContaining({ phase: "running", turn: 1, limits: expect.objectContaining({ counted: { turnsPerSession: 0, tokensPerSession: spent, costPerSession: 0 } }) as unknown }));
		expect(runs.status().turn).toBe(1);

		statuses.length = 0;
		answerWithResync({}, {});
		await runs.call("limits", { turnsPerSession: 1 });
		await ended(runs.call("start", {}));

		expect(statuses.at(-1)).toMatchObject({ phase: "running", turn: 1, limits: { counted: { turnsPerSession: 1, tokensPerSession: spent } } });
	});

	test("counts the turns played as turns end, and keeps the count after a stop", async () => {
		const info = vi.spyOn(logger, "info");
		const statuses: SessionStatus[] = [];
		const { control: runs } = control({ turnCount: 3 });

		expect(runs.status().limits).toMatchObject({ values: { turnsPerSession: 3 }, counted: { turnsPerSession: 0 }, overrides: [] });

		runs.onStatus((status) => statuses.push(status));
		await ended(runs.call("start", {}));
		runs.onEvent(onTurn(1));
		await vi.waitFor(() => expect(info).toHaveBeenCalledWith("turn_ended", expect.any(String), { player: 3, turn: 1 }));

		expect(statuses.at(-1)?.limits).toMatchObject({ values: { turnsPerSession: 3 }, counted: { turnsPerSession: 1 } });

		await ended(runs.call("stop", { reason: "Ctrl+C was pressed" }));

		expect(runs.status().limits).toMatchObject({ values: { turnsPerSession: 3 }, counted: { turnsPerSession: 1 } });
	});

	test("stops calling a listener once it is removed", async () => {
		const { control: runs } = control();
		const listener = vi.fn();

		runs.onStatus(listener)();
		await ended(runs.call("start", {}));

		expect(listener).not.toHaveBeenCalled();
	});

});
