// Tests: docs/design/memory.md#restore

import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import type { GameClient } from "../../src/game/client.js";
import { Logger } from "../../src/log.js";
import { type AgentMemory, createAgentMemory } from "../../src/memory/agent-memory.js";
import type { Checkpoints } from "../../src/memory/checkpoints.js";
import { memoryFolder, readMemory, writePlan } from "../../src/memory/store.js";

const NOW = new Date("2026-12-31T10:20:30.456Z");
const ASIDE = ".old-2026-12-31T10-20-30-456Z";

const id = (n: number): string => `6b360493-ce51-8f99-ac08-${String(n).padStart(12, "0")}`;

let root: string;
let configFile: string;
let folder: string;
let fallback: string;
let logger: Logger;
let warned: MockInstance<Logger["warn"]>;
let kept: string[];
let ids: Partial<Checkpoints>;
let failure: string | undefined;
let game: EventEmitter & { isConnected: boolean; call: ReturnType<typeof vi.fn>; lines: ReturnType<typeof vi.fn> };
let memory: AgentMemory;

const startBridge = (): AgentMemory => createAgentMemory(game as unknown as GameClient, logger, configFile, () => NOW);

beforeEach(() => {
	root = fs.mkdtempSync(path.join(os.tmpdir(), "agent-memory-"));
	configFile = path.join(root, "bridge", "sentient-systems.yaml");
	folder = path.join(root, "Saves", "Sentient Systems", "Memory");
	fallback = path.join(root, "bridge", "memory", "checkpoints");
	kept = [];
	failure = undefined;
	ids = { saves: [], next: id(1) };
	logger = new Logger("error");
	warned = vi.spyOn(logger, "warn");
	game = Object.assign(new EventEmitter(), {
		isConnected: true,
		call: vi.fn(() => Promise.resolve(failure === undefined ? { ok: true, value: { folder, saves: [], ...ids } } : { ok: false, error: failure })),
		lines: vi.fn((_name: string, [kid]: string[]) => {
			kept.push(kid);

			return Promise.resolve([]);
		}),
	});
	memory = startBridge();
});

afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(root, { recursive: true, force: true });
});

const plan = (player = 0): string => readMemory(memoryFolder(configFile, player), NOW).memory.plan;
const setPlan = (text: string, player = 0): void => writePlan(memoryFolder(configFile, player), text);
const snapshotPlan = (n: number, player = 0): string => readMemory(path.join(folder, id(n), `player-${player}`), NOW).memory.plan;
const snapshots = (): string[] => fs.readdirSync(folder).sort();
const events = (): string[] => warned.mock.calls.map(([event]) => event);
const save = (saved: number, next: number): Promise<void> => memory.onEvent({ type: "game_saved", used: { checkpoint: id(saved), next: id(next) } });

// The game as a load of a save leaves it.
function load(loaded: number | undefined, next: number, more: Partial<Checkpoints> = {}): Promise<void> {
	ids = { ...(loaded === undefined ? {} : { loaded: id(loaded) }), saves: [], next: id(next), ...more };

	return memory.check();
}

describe("a win", () => {
	const win = (used?: { checkpoint: string; next: string }): Promise<void> => memory.onEvent({ type: "game_over", turn: 91, victory: "VICTORY_CULTURE", winners: [0], used });

	test("gets a copy of the memory as a save does, and the next save gets its own", async () => {
		await memory.check();
		setPlan("Won");
		await win({ checkpoint: id(1), next: id(2) });
		setPlan("Played on");
		await save(2, 3);

		expect([snapshotPlan(1), snapshotPlan(2)]).toEqual(["Won", "Played on"]);
		expect(kept).toEqual([id(1), id(2)]);
	});

	test("with no ID gets no copy", async () => {
		await memory.check();
		setPlan("Won");
		await win();

		expect(fs.existsSync(path.join(folder, id(1)))).toBe(false);
	});
});

describe("a save", () => {
	test("gets a copy of every agent's memory under its ID, and the game is told", async () => {
		await memory.check();
		setPlan("Culture");
		setPlan("Science", 12);
		await save(1, 2);

		expect(snapshots()).toEqual([id(1)]);
		expect([snapshotPlan(1), snapshotPlan(1, 12)]).toEqual(["Culture", "Science"]);
		expect(kept).toEqual([id(1)]);
		expect(warned).not.toHaveBeenCalled();
	});

	test("is copied before the call returns, so a later write isn't in it", async () => {
		await memory.check();
		setPlan("Before");

		const taken = save(1, 2);

		setPlan("After");
		await taken;
		await save(2, 3);

		expect([snapshotPlan(1), snapshotPlan(2)]).toEqual(["Before", "After"]);
	});

	test("leaves out memory that moved aside, and other files", async () => {
		await memory.check();
		setPlan("Culture");
		writePlan(`${memoryFolder(configFile, 0)}.old-2026-12-31`, "Old");
		await save(1, 2);

		expect(fs.readdirSync(path.join(folder, id(1)))).toEqual(["player-0"]);
	});

	test("gets an empty snapshot when no agent has memory", async () => {
		await memory.check();
		await save(1, 2);

		expect(fs.readdirSync(path.join(folder, id(1)))).toEqual([]);
	});

	test("replaces what a crash left of its copy", async () => {
		await memory.check();
		fs.mkdirSync(path.join(folder, `${id(1)}.tmp`, "player-7"), { recursive: true });
		setPlan("Culture");
		await save(1, 2);

		expect(snapshots()).toEqual([id(1)]);
		expect(fs.readdirSync(path.join(folder, id(1)))).toEqual(["player-0"]);
	});

	test("of another game, before its restore, gets no copy of this memory", async () => {
		await memory.check();
		setPlan("Culture");
		await save(8, 9);

		expect(snapshots()).toEqual([]);
		expect(kept).toEqual([]);
	});

	test("that can't be copied warns, leaves nothing, and the next save still gets one", async () => {
		await memory.check();
		setPlan("Culture");
		vi.spyOn(fs, "cpSync").mockImplementationOnce(() => {
			throw new Error("Disk full");
		});
		await save(1, 2);

		expect(warned.mock.calls).toEqual([["snapshot_failed", `The agents' memory wasn't copied under checkpoint ID ${id(1)}: Disk full`, { id: id(1), reason: "Disk full" }]]);
		expect(snapshots()).toEqual([]);
		expect(kept).toEqual([]);

		await save(2, 3);
		expect(snapshots()).toEqual([id(2)]);
	});

	test("keeps its snapshot when the game can't be told, and warns", async () => {
		await memory.check();
		game.lines.mockRejectedValue(new Error("Disconnected from the tuner"));
		await save(1, 2);

		expect(snapshots()).toEqual([id(1)]);
		expect(warned.mock.calls).toEqual([["snapshot_not_kept", "The note of the last memory snapshot failed: Disconnected from the tuner", { id: id(1) }]]);
	});
});

describe("the snapshots' folder", () => {
	test("is made when it's missing, with nothing in it", async () => {
		folder = folder.replaceAll("\\", "/");
		await memory.check();

		expect(snapshots()).toEqual([]);
		expect(warned).not.toHaveBeenCalled();
	});

	test("is beside the config file when the game gives no path, with a warning", async () => {
		ids.folder = undefined;
		await memory.check();
		await save(1, 2);

		expect(warned.mock.calls).toEqual([["snapshot_folder", `The game gave no path for its saves, so memory snapshots go to ${fallback}. A copy of your saves won't hold the agents' memory`, { folder: fallback }]]);
		expect(fs.readdirSync(fallback)).toEqual([id(1)]);
	});

	test("is beside the config file when the bridge can't write to the game's, with a warning", async () => {
		fs.writeFileSync(path.join(root, "Saves"), "not a folder");
		await memory.check();
		await save(1, 2);

		expect(warned.mock.calls[0][1]).toContain(`The bridge can't write to ${folder} (`);
		expect(fs.readdirSync(fallback)).toEqual([id(1)]);
	});

	test("beside the config file is still searched once the game's works again", async () => {
		ids.folder = undefined;
		await memory.check();
		setPlan("Culture");
		await save(1, 2);
		setPlan("Science");
		await load(1, 3);

		expect(plan()).toBe("Culture");
	});
});

describe("a load", () => {
	test("brings back each save's memory, twice in a row, on two branches at one turn", async () => {
		await memory.check();
		setPlan("Shared");
		await save(1, 2);
		setPlan("Branch A");
		setPlan("Only in A", 4);
		await save(2, 3);
		await load(1, 4);
		expect([plan(), plan(4)]).toEqual(["Shared", ""]);

		setPlan("Branch B");
		await save(4, 5);

		for (const [saved, next, text] of [[2, 6, "Branch A"], [4, 7, "Branch B"], [2, 8, "Branch A"], [4, 9, "Branch B"]] as const) {
			await load(saved, next);
			expect(plan()).toBe(text);
			setPlan("Undone by the next load");
		}

		expect([snapshotPlan(1), snapshotPlan(2), snapshotPlan(4)]).toEqual(["Shared", "Branch A", "Branch B"]);
		expect(warned).not.toHaveBeenCalled();
		expect(fs.readdirSync(path.join(root, "bridge", "memory")).filter((name) => name.includes(".old-"))).toEqual([]);
	});

	test("tells the game that the loaded save has a snapshot", async () => {
		await memory.check();
		await save(1, 2);
		await save(2, 3);
		kept = [];
		await load(2, 4, { snapshot: id(1) });

		expect(kept).toEqual([id(2)]);
	});

	test("of an autosave that saves again at once gives that save the loaded memory", async () => {
		await memory.check();
		setPlan("Turn 2");
		await save(1, 2);
		setPlan("Turn 9");
		await save(3, 4);
		await load(1, 4, { saves: [id(3)] });

		expect(plan()).toBe("Turn 2");
		expect(snapshotPlan(3)).toBe("Turn 2");
	});

	test("of a save with no snapshot uses the last one before it, and warns", async () => {
		await memory.check();
		setPlan("Culture");
		await save(1, 2);
		setPlan("Another game");
		await load(5, 6, { snapshot: id(1) });

		expect(plan()).toBe("Culture");
		expect(events()).toEqual(["memory_older"]);
		expect(snapshots()).toEqual([id(1)]);
	});

	test("of a save with no snapshot at all starts empty, and warns", async () => {
		await memory.check();
		setPlan("Culture");
		await save(1, 2);
		await load(5, 6);

		expect(plan()).toBe("");
		expect(events()).toEqual(["memory_empty"]);
	});

	test("of a new game starts empty, with no warning when a snapshot holds the old memory", async () => {
		await memory.check();
		setPlan("Culture");
		await save(1, 2);
		await load(undefined, 6);

		expect(plan()).toBe("");
		expect(warned).not.toHaveBeenCalled();
	});

	test("moves memory that no snapshot holds aside, and warns", async () => {
		setPlan("From before checkpoint IDs");
		await memory.check();

		expect(plan()).toBe("");
		expect(events()).toEqual(["memory_empty"]);
		expect(warned.mock.calls[0][1]).toContain(ASIDE);
		expect(readMemory(`${memoryFolder(configFile, 0)}${ASIDE}`, NOW).memory.plan).toBe("From before checkpoint IDs");
	});

	test("moves such memory aside also when the loaded save has a snapshot", async () => {
		writePlan(path.join(folder, id(1), "player-0"), "Culture");
		setPlan("From before checkpoint IDs");
		await load(1, 2);

		expect(plan()).toBe("Culture");
		expect(readMemory(`${memoryFolder(configFile, 0)}${ASIDE}`, NOW).memory.plan).toBe("From before checkpoint IDs");
	});

	test("that fails halfway puts every agent's memory back", async () => {
		await memory.check();
		setPlan("Culture");
		setPlan("Science", 1);
		await save(1, 2);
		setPlan("Later");
		setPlan("Later too", 1);

		const rename = fs.renameSync;
		let renames = 0;

		vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
			// The first new folder, after both old ones moved away.
			if (String(from).includes("restore.tmp") && (renames += 1) === 1) {
				throw new Error("EPERM");
			}

			rename(from, to);
		});
		await load(1, 3);

		expect([plan(), plan(1)]).toEqual(["Later", "Later too"]);
		expect(events()).toEqual(["memory_restore_failed"]);
	});

	test("never follows an ID that isn't a UUID", async () => {
		const outside = path.join(folder, "..", "outside", "player-0");

		writePlan(outside, "Planted");
		await memory.check();
		ids = { loaded: "../outside", saves: [], next: id(2) };
		await memory.check();

		expect(plan()).toBe("");
	});

	test("that can't replace the memory keeps it, warns, and makes no snapshot of it", async () => {
		await memory.check();
		setPlan("Culture");
		await save(1, 2);
		setPlan("Later");
		vi.spyOn(fs, "cpSync").mockImplementationOnce(() => {
			throw new Error("EBUSY");
		});
		await load(1, 3);

		expect(plan()).toBe("Later");
		expect(events()).toEqual(["memory_restore_failed"]);

		await save(3, 4);
		expect(snapshots()).toEqual([id(1)]);

		await load(1, 4, { saves: [id(3)] });
		expect([plan(), snapshotPlan(3)]).toEqual(["Culture", "Culture"]);
	});

	test("whose IDs can't be read keeps the memory, and warns", async () => {
		await memory.check();
		setPlan("Culture");
		failure = "No answer";
		await memory.check();

		expect(plan()).toBe("Culture");
		expect(events()).toEqual(["checkpoints_unread"]);
	});

	test("that drops the connection doesn't warn, since the next connect checks again", async () => {
		game.isConnected = false;
		failure = "Disconnected from the tuner";
		await memory.onEvent({ type: "game_ready", turn: 1 });

		expect(warned).not.toHaveBeenCalled();
	});

	test("with no next ID keeps the memory, and warns", async () => {
		setPlan("Culture");
		ids = { saves: [] };
		await memory.check();

		expect(plan()).toBe("Culture");
		expect(events()).toEqual(["memory_unchecked"]);
	});
});

describe("a bridge that restarts", () => {
	test("in the same game keeps the memory, with your edits, also on turn 1", async () => {
		await memory.check();
		setPlan("Turn 1");
		memory = startBridge();
		setPlan("Edited by hand");
		await memory.check();

		expect(plan()).toBe("Edited by hand");
		expect(warned).not.toHaveBeenCalled();
	});

	test("gives each save it missed the memory it has", async () => {
		await memory.check();
		setPlan("Culture");
		await save(1, 2);
		setPlan("Science");
		memory = startBridge();
		ids = { saves: [id(1), id(2), id(3)], next: id(4), snapshot: id(1) };
		kept = [];
		await memory.check();

		expect(snapshots()).toEqual([id(1), id(2), id(3)]);
		expect([snapshotPlan(1), snapshotPlan(2), snapshotPlan(3)]).toEqual(["Culture", "Science", "Science"]);
		expect(kept).toEqual([id(3)]);
	});

	test("keeps the memory when the save it missed was loaded", async () => {
		await memory.check();
		setPlan("Culture");
		memory = startBridge();
		await load(1, 2);

		expect(plan()).toBe("Culture");
		expect(snapshotPlan(1)).toBe("Culture");
		expect(warned).not.toHaveBeenCalled();
	});

	test("after a load of another game doesn't give that game's saves this memory", async () => {
		await memory.check();
		setPlan("Culture");
		await save(1, 2);
		memory = startBridge();
		await load(undefined, 9, { saves: [id(7), id(8)] });

		expect(plan()).toBe("");
		expect([snapshotPlan(7), snapshotPlan(8)]).toEqual(["", ""]);
	});

	test("with a file it can't read for the memory's ID restores the save", async () => {
		await memory.check();
		setPlan("Culture");
		await save(1, 2);
		setPlan("Later");
		fs.writeFileSync(path.join(root, "bridge", "memory", "checkpoint.json"), "{");
		memory = startBridge();
		await load(1, 3);

		expect(plan()).toBe("Culture");
	});

	test("warns when it can't note the memory's ID, and goes on", async () => {
		fs.mkdirSync(path.join(root, "bridge", "memory", "checkpoint.json"), { recursive: true });
		await memory.check();
		await save(1, 2);

		expect(events()).toEqual(["memory_tie_failed", "memory_tie_failed"]);
		expect(snapshots()).toEqual([id(1)]);
	});
});

describe("the wait for a restore", () => {
	test("holds back a use and a save until the check is done", async () => {
		await memory.check();
		setPlan("Culture");
		await save(1, 2);
		setPlan("Later");

		const loading = load(1, 3);
		const used = memory.use(0, (agentFolder) => readMemory(agentFolder, NOW).memory.plan);
		const saved = save(3, 4);

		await Promise.all([loading, saved]);

		expect(await used).toBe("Culture");
		expect(snapshotPlan(3)).toBe("Culture");
	});

	test("lasts through a second check that starts during the first", async () => {
		const first = memory.onEvent({ type: "game_ready", turn: 1 });

		let connected = false;
		const second = memory.check(() => Promise.resolve().then(() => {
			connected = true;
		}));

		expect(await memory.use(0, () => connected)).toBe(true);
		await Promise.all([first, second]);
	});

	test("lasts from a load that drops the connection until the check on the next connect", async () => {
		await memory.check();
		setPlan("Culture");
		await save(1, 2);
		setPlan("Later");
		game.on("connected", () => void load(1, 3));
		game.isConnected = false;
		failure = "Disconnected from the tuner";
		await memory.onEvent({ type: "game_ready", turn: 1 });

		const used = memory.use(0, (agentFolder) => readMemory(agentFolder, NOW).memory.plan);

		await new Promise((resolve) => { setTimeout(resolve, 20); });
		game.isConnected = true;
		failure = undefined;
		game.emit("connected");

		expect(await used).toBe("Culture");
	});

	test("ends after a while when the game never comes back", async () => {
		vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort());
		game.isConnected = false;
		failure = "Disconnected from the tuner";
		await memory.check();

		expect(await memory.use(0, () => "open")).toBe("open");
	});

	test("ends when the step before the check fails, and the failure goes to the caller", async () => {
		await expect(memory.check(() => Promise.reject(new Error("No core mod")))).rejects.toThrow("No core mod");
		expect(await memory.use(0, () => "open")).toBe("open");
		expect(game.call).not.toHaveBeenCalled();
	});

	test("rejects when the action fails", async () => {
		await expect(memory.use(2, () => {
			throw new Error("Disk full");
		})).rejects.toThrow("Disk full");
	});

	test("isn't started by another event", async () => {
		await memory.onEvent({ type: "turn", playerId: 0, again: 0 });

		expect(game.call).not.toHaveBeenCalled();
	});
});

describe("a turn's memory", () => {
	test("can't be written once a load has restored another, until the next turn starts", async () => {
		await memory.check();
		setPlan("Culture");
		await save(1, 2);

		const turns = memory.forTurns();

		await turns.start(0, () => undefined);
		await turns.use(0, (agentFolder) => writePlan(agentFolder, "Later"));

		const loading = load(1, 3);
		const late = turns.use(0, (agentFolder) => writePlan(agentFolder, "Too late"));

		await expect(late).rejects.toThrow("Another save was loaded since this turn started");
		await loading;
		expect(plan()).toBe("Culture");

		await turns.start(0, () => undefined);
		await turns.use(0, (agentFolder) => writePlan(agentFolder, "The turn again"));
		expect(plan()).toBe("The turn again");
	});

	test("goes on through a reconnect in the same game", async () => {
		await memory.check();

		const turns = memory.forTurns();

		await turns.start(0, () => undefined);
		await memory.check();
		await turns.use(0, (agentFolder) => writePlan(agentFolder, "Culture"));

		expect(plan()).toBe("Culture");
	});
});
