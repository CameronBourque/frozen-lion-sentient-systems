// Tests for control/runs.ts: runs start and stop against the fake game, with
// the end-turn-only runner, so no model is called.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { endTurnOnlyRunner } from "../../src/agents/runners/end-turn-only-runner.js";
import { type Config, NO_PRICE } from "../../src/config.js";
import { type ControlContext, createControl } from "../../src/control/runs.js";
import type { CoreEvent } from "../../src/events.js";
import { Logger } from "../../src/log.js";
import type { ChooseIo } from "../../src/model/choose.js";
import type { CallModeSupport, ProviderDef } from "../../src/model/providers/provider.js";
import type { TunerClient } from "../../src/tuner/client.js";
import { answerStash } from "../mcp/tools.js";
import { configWithKeys, realProviders } from "../model/fake-providers.js";
import { MINIMAL_STATE } from "../state/minimal-state.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";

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
// plays with the end-turn-only runner.
function readyOpenAi(): ProviderDef[] {
	return realProviders().map(({ name, modes }) => ({
		name,
		modes: { "api-key": { ...modes["api-key"] as CallModeSupport, ready: () => ({ ok: true }), runner: () => ({ ok: true, runner: endTurnOnlyRunner() }) } },
	}));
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
}

// A control with no terminal, whose onStopped is a mock.
function control({ config = configWithKeys({}), mcp = false, endTurnOnly = true, turns, choose = {} }: Options = {}): { control: ReturnType<typeof createControl>; onStopped: ReturnType<typeof vi.fn> } {
	const onStopped = vi.fn();
	const context: ControlContext = {
		started: { config, path: path.join(root, "sentient-systems.yaml"), mcp, endTurnOnly, turns },
		client,
		logger,
		knowledge: new Map(),
		memory: (playerID) => path.join(root, `player-${playerID}`),
		choose: { providers: [], facts: () => Promise.resolve({ ok: true, facts: {} }), ...choose },
		onStopped,
		now: () => new Date("2026-12-07T12:00:00Z"),
	};

	return { control: createControl(context), onStopped };
}

function sent(): string[] {
	return game.commands.map(({ lua }) => lua);
}

// Resolves once onStopped is called.
function stopped(onStopped: ReturnType<typeof vi.fn>): Promise<void> {
	return vi.waitFor(() => expect(onStopped).toHaveBeenCalledOnce());
}

test("with --end-turn-only, a run ends each turn with force and calls no model", async () => {
	const info = vi.spyOn(logger, "info");
	const { control: runs } = control();

	expect(await runs.start()).toBe(true);
	runs.onEvent(TURN_3);

	await vi.waitFor(() => expect(sent()).toContain(`SentientSystems_Stash(${FORCED_END})`));
	expect(info).toHaveBeenCalledWith("end_turn_only", expect.any(String));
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
	const { control: runs, onStopped } = control({ turns: 1 });

	await runs.start();
	runs.onEvent(TURN_3);
	await stopped(onStopped);

	expect(runs.stopping()).toBe(true);
	expect(warn).toHaveBeenCalledWith("stopped", "Stopped the bridge: The agents reached --turns 1. The run spent 0 tokens", { reason: "The agents reached --turns 1", tokens: 0, cost: 0 });

	await runs.stop("Ctrl+C was pressed");

	expect(onStopped).toHaveBeenCalledOnce();
});

test("a run stops when a turn stops it", async () => {
	answerStash(game, { "SentientSystems_GetState(3)": MINIMAL_STATE, [FORCED_END]: { ok: false, reason: "A diplomacy session is open." } });

	const warn = vi.spyOn(logger, "warn");
	const { control: runs, onStopped } = control();

	await runs.start();
	runs.onEvent(TURN_3);
	await stopped(onStopped);

	expect(warn).toHaveBeenCalledWith("stopped", expect.stringContaining("A turn stopped the run"), expect.anything());
});

test("a run stops when the game is over", async () => {
	const warn = vi.spyOn(logger, "warn");
	const { control: runs, onStopped } = control();

	await runs.start();
	runs.onEvent({ type: "game_over", turn: 91, victory: "VICTORY_CULTURE", winners: [3] });
	await stopped(onStopped);

	expect(warn).toHaveBeenCalledWith("stopped", expect.stringContaining("The game ended with VICTORY_CULTURE"), expect.anything());
});

test("a stop before any run starts stops nothing but still reports it", async () => {
	const { control: runs, onStopped } = control();

	runs.onEvent(TURN_3);
	await runs.stop("Ctrl+C was pressed");

	expect(onStopped).toHaveBeenCalledOnce();
	expect(sent()).toEqual([]);
});
