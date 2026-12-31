// Tests: docs/design/core/bridge/connect-and-load.md

import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import { type ConnectOptions, onConnect } from "../src/connect.js";
import type { GameClient } from "../src/game/client.js";
import { Logger } from "../src/log.js";
import { createAgentMemory } from "../src/memory/agent-memory.js";
import { Tag } from "../src/tuner/framing.js";
import { type FakeGame, startGame } from "./tuner/fake-game.js";

describe("onConnect", () => {
	let game: FakeGame;
	let client: GameClient;
	let logged: MockInstance<typeof console.log>;
	let warned: MockInstance<typeof console.warn>;
	const logger = new Logger("debug");
	let folder: string;
	let snapshotFolder: string;
	let noRun: ConnectOptions;

	beforeEach(async () => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "connect-"));
		snapshotFolder = path.join(folder, "Saves", "Memory");
		({ game, client } = await startGame());
		noRun = { isRunOn: () => false, memory: createAgentMemory(client, logger, path.join(folder, "sentient-systems.yaml")) };
		logged = vi.spyOn(console, "log").mockImplementation(() => {});
		warned = vi.spyOn(console, "warn").mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		fs.rmSync(folder, { recursive: true, force: true });
	});

	// The text of the only warning, without the time in front.
	function warning(): string {
		expect(warned).toHaveBeenCalledOnce();

		return String(warned.mock.calls[0][0]).replace(/^.*? {2}warning: /, "");
	}

	const READ_CHECKPOINTS = "SentientSystems_Stash(SentientSystems_GetCheckpoints())";

	const NEXT = "6b360495-c891-8959-a557-9dcf383a6d16";
	const NEXT_LINE = `The game's next save takes checkpoint ID ${NEXT}`;

	// Other Lua prints nothing.
	function answer(lines: Record<string, string[]>, checkpoints: object = { saves: [], next: NEXT }): void {
		const json = JSON.stringify({ folder: snapshotFolder, ...checkpoints });
		const all: Record<string, string[]> = { [READ_CHECKPOINTS]: ["1"], "SentientSystems_PrintPiece(1)": [json], ...lines };

		game.onCommand = (_stateIndex, lua) => ({ output: all[lua] ?? [] });
	}

	// The calls the game got, without the read of the stashed JSON.
	function calls(): string[] {
		return game.commands.map(({ lua }) => lua).filter((lua) => !lua.startsWith("SentientSystems_PrintPiece"));
	}

	test("calls for the version, the checkpoint IDs, the seat claim, and then the resync in the core mod's state", async () => {
		answer({
			"SentientSystems_GetVersion()": ["[SENTIENTSYSTEMS] CORE_VERSION 0.1.0"],
			"SentientSystems_Resync()": ["[SENTIENTSYSTEMS] AGENT_TURN 0"],
		});

		await onConnect(client, logger, noRun);

		expect(calls()).toEqual(["SentientSystems_GetVersion()", READ_CHECKPOINTS, "SentientSystems_SetSeatClaim(false)", "SentientSystems_Resync()"]);
		expect(game.commands.every(({ stateIndex }) => stateIndex === 130)).toBe(true);
		expect(logged.mock.calls.map(([line]) => String(line).replace(/^.*? {2}/, ""))).toEqual(["Core mod version is 0.1.0", NEXT_LINE, "Player 0's turn started"]);
		expect(warned).not.toHaveBeenCalled();
	});

	test("passes each event to onEvent, so a resync starts the active turn", async () => {
		answer({
			"SentientSystems_GetVersion()": ["[SENTIENTSYSTEMS] CORE_VERSION 0.1.0"],
			"SentientSystems_Resync()": ["[SENTIENTSYSTEMS] AGENT_TURN 0"],
		});

		const onEvent = vi.fn();

		await onConnect(client, logger, noRun, { onEvent });

		expect(onEvent.mock.calls).toEqual([[{ type: "version", version: "0.1.0" }], [{ type: "turn", playerId: 0, again: 0 }]]);
	});

	// A run may start or stop while the version call waits.
	test("claims the seat for a run that goes on when the claim is sent", async () => {
		let isRunOn = false;

		answer({});

		const answered = game.onCommand;

		game.onCommand = (stateIndex, lua) => {
			isRunOn ||= lua === "SentientSystems_GetVersion()";

			return answered(stateIndex, lua);
		};

		await onConnect(client, logger, { ...noRun, isRunOn: () => isRunOn });

		expect(calls()).toEqual(["SentientSystems_GetVersion()", READ_CHECKPOINTS, "SentientSystems_SetSeatClaim(true)", "SentientSystems_Resync()"]);
	});

	test.each([
		{ name: "a new game", json: { saves: [], next: "c" }, before: [] },
		{ name: "a loaded save", json: { loaded: "a", saves: [], next: "c" }, before: ["a"] },
		{ name: "saves that the bridge missed", json: { loaded: "a", saves: ["b1", "b2"], next: "c" }, before: ["a", "b1", "b2"] },
	])("logs the next checkpoint ID and those before it, in $name", async ({ json, before }) => {
		const log = vi.spyOn(logger, "log");

		answer({}, json);
		await onConnect(client, logger, noRun);

		expect(log).toHaveBeenCalledWith("info", "checkpoint", "The game's next save takes checkpoint ID c", { id: "c", before });
	});

	test("holds the memory back until the resync, so its turn reads the restored one", async () => {
		const { memory } = noRun;
		const seen: string[] = [];

		answer({ "SentientSystems_Resync()": ["[SENTIENTSYSTEMS] AGENT_TURN 0"] });

		const connected = onConnect(client, logger, noRun, { onEvent: () => seen.push("turn") });
		const used = memory.use(0, () => seen.push("memory"));

		expect(seen).toEqual([]);
		await Promise.all([connected, used]);
		expect(seen).toEqual(["memory", "turn"]);
	});

	test("warns when the checkpoint IDs can't be read, and still resyncs", async () => {
		answer({}, { saves: undefined });
		await onConnect(client, logger, noRun);

		expect(warning()).toMatch(/^Couldn't read the game's checkpoint IDs, so the agents keep the memory they have, .*: The core mod's checkpoints JSON doesn't match the schema/);
		expect(calls().at(-1)).toBe("SentientSystems_Resync()");
	});

	test("makes the folder for memory snapshots that the core mod names", async () => {
		answer({});
		await onConnect(client, logger, noRun);

		expect(fs.readdirSync(snapshotFolder)).toEqual([]);
		expect(warned).not.toHaveBeenCalled();
	});

	test("warns when the game gives no path for its saves, and still resyncs", async () => {
		answer({}, { saves: [], next: NEXT, folder: undefined });
		await onConnect(client, logger, noRun);

		expect(warning()).toMatch(/^The game gave no path for its saves, so memory snapshots go to /);
		expect(calls().at(-1)).toBe("SentientSystems_Resync()");
	});

	test("logs only the version between turns, when the resync prints nothing", async () => {
		answer({ "SentientSystems_GetVersion()": ["[SENTIENTSYSTEMS] CORE_VERSION 0.1.0"] });

		await onConnect(client, logger, noRun);

		expect(logged).toHaveBeenCalledTimes(2);
		expect(warned).not.toHaveBeenCalled();
	});

	test("warns about a version line that doesn't parse", async () => {
		answer({ "SentientSystems_GetVersion()": ["[SENTIENTSYSTEMS] CORE_VERSION nil"] });

		await onConnect(client, logger, noRun);

		expect(warning()).toMatch(/^CORE_VERSION needs one version/);
	});

	test("warns when the core mod's state isn't loaded", async () => {
		game.states = [{ index: 0, name: "Main State" }];

		await onConnect(client, logger, noRun);

		expect(warning()).toMatch(/^The core mod's state SentientSystemsCore_UI isn't loaded\. Turn on Sentient Systems Core/);
	});

	test("warns when the game doesn't answer in time", async () => {
		game.onCommand = () => undefined;

		await onConnect(client, logger, noRun);

		expect(warning()).toMatch(/^The game didn't answer the core mod check in time/);
	});

	test("warns with the game's error when the call fails in Lua, and skips the resync", async () => {
		game.onCommand = () => ({ luaError: "attempt to call a nil value" });

		await onConnect(client, logger, noRun);

		expect(warning()).toBe("The core mod check failed in the game: attempt to call a nil value");
		expect(game.commands.map(({ lua }) => lua)).toEqual(["SentientSystems_GetVersion()"]);
	});

	test("warns when the resync fails after the version call works", async () => {
		answer({ "SentientSystems_GetVersion()": ["[SENTIENTSYSTEMS] CORE_VERSION 0.1.0"] });

		const answered = game.onCommand;

		game.onCommand = (stateIndex, lua) => lua === "SentientSystems_Resync()" ? { luaError: "attempt to index a nil value" } : answered(stateIndex, lua);

		await onConnect(client, logger, noRun);

		expect(logged).toHaveBeenCalledWith(expect.stringMatching(/ {2}Core mod version is 0\.1\.0$/));
		expect(warning()).toBe("The core mod check failed in the game: attempt to index a nil value");
	});

	test("warns when the game drops the connection during the call", async () => {
		game.silentTags.add(Tag.Command);

		const done = onConnect(client, logger, noRun);

		await once(game, "frame");
		await game.dropClient();
		await done;

		expect(warning()).toBe("The core mod check failed: Disconnected from the tuner");
	});

	test("warns about a failure that isn't an Error", async () => {
		vi.spyOn(client, "lines").mockRejectedValue("boom");

		await onConnect(client, logger, noRun);

		expect(warning()).toBe("The core mod check failed: boom");
	});
});
