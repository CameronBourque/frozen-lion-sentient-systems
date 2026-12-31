// Tests: docs/design/memory.md#snapshots

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import { Logger } from "../../src/log.js";
import { createSnapshots, type Snapshots } from "../../src/memory/snapshots.js";
import { memoryFolder, writePlan } from "../../src/memory/store.js";

const ID = "6b360493-ce51-8f99-ac08-86d7a9590c5c";
const NEXT = "6b360495-c891-8959-a557-9dcf383a6d16";

let root: string;
let configFile: string;
let folder: string;
let fallback: string;
let lines: ReturnType<typeof vi.fn<(name: string, args?: unknown[]) => Promise<string[]>>>;
let warned: MockInstance<Logger["warn"]>;
let snapshots: Snapshots;

beforeEach(() => {
	root = fs.mkdtempSync(path.join(os.tmpdir(), "snapshots-"));
	configFile = path.join(root, "bridge", "sentient-systems.yaml");
	folder = path.join(root, "Saves", "Sentient Systems", "Memory");
	fallback = path.join(root, "bridge", "memory", "checkpoints");
	lines = vi.fn(() => Promise.resolve([]));

	const logger = new Logger("error");

	warned = vi.spyOn(logger, "warn");
	snapshots = createSnapshots({ lines }, logger, configFile);
});

afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(root, { recursive: true, force: true });
});

function planIn(snapshot: string, player: number): string {
	return fs.readFileSync(path.join(snapshot, `player-${player}`, "plan.md"), "utf8");
}

describe("open", () => {
	test("makes the core mod's folder, and leaves nothing in it", () => {
		snapshots.open(folder.replaceAll("\\", "/"));

		expect(fs.readdirSync(folder)).toEqual([]);
		expect(warned).not.toHaveBeenCalled();
	});

	test("warns when the game gives no path, and falls back beside the config file", async () => {
		snapshots.open(undefined);
		await snapshots.take(ID);

		expect(warned.mock.calls).toEqual([["snapshot_folder", `The game gave no path for its saves, so memory snapshots go to ${fallback}. A copy of your saves won't hold the agents' memory`, { folder: fallback }]]);
		expect(fs.readdirSync(fallback)).toEqual([ID]);
	});

	test("warns when it can't write to the folder, and falls back beside the config file", async () => {
		fs.writeFileSync(path.join(root, "Saves"), "not a folder");
		snapshots.open(folder);
		await snapshots.take(ID);

		expect(warned).toHaveBeenCalledOnce();
		expect(warned.mock.calls[0][1]).toContain(`The bridge can't write to ${folder} (`);
		expect(fs.readdirSync(fallback)).toEqual([ID]);
	});
});

describe("take", () => {
	test("copies every agent's memory under the save's ID, and tells the game", async () => {
		writePlan(memoryFolder(configFile, 0), "Culture");
		writePlan(memoryFolder(configFile, 12), "Science");
		snapshots.open(folder);
		await snapshots.take(ID);

		const snapshot = path.join(folder, ID);

		expect(fs.readdirSync(folder)).toEqual([ID]);
		expect(planIn(snapshot, 0)).toContain("Culture");
		expect(planIn(snapshot, 12)).toContain("Science");
		expect(lines.mock.calls).toEqual([["SentientSystems_KeepSnapshot", [ID]]]);
		expect(warned).not.toHaveBeenCalled();
	});

	test("copies before it returns, so a later write isn't in the snapshot", async () => {
		writePlan(memoryFolder(configFile, 0), "Before");
		snapshots.open(folder);

		const taken = snapshots.take(ID);

		writePlan(memoryFolder(configFile, 0), "After");
		await taken;
		await snapshots.take(NEXT);

		expect(planIn(path.join(folder, ID), 0)).toContain("Before");
		expect(planIn(path.join(folder, NEXT), 0)).toContain("After");
	});

	test("leaves out memory that moved aside, and other files", async () => {
		writePlan(memoryFolder(configFile, 0), "Culture");
		writePlan(`${memoryFolder(configFile, 0)}.old-2026-12-31`, "Old");
		fs.writeFileSync(path.join(root, "bridge", "memory", "notes.txt"), "mine");
		snapshots.open(folder);
		await snapshots.take(ID);

		expect(fs.readdirSync(path.join(folder, ID))).toEqual(["player-0"]);
	});

	test("makes an empty snapshot when no agent has memory", async () => {
		snapshots.open(folder);
		await snapshots.take(ID);

		expect(fs.readdirSync(path.join(folder, ID))).toEqual([]);
	});

	test("never changes a snapshot that is there", async () => {
		writePlan(memoryFolder(configFile, 0), "First");
		snapshots.open(folder);
		await snapshots.take(ID);
		writePlan(memoryFolder(configFile, 0), "Second");
		await snapshots.take(ID);

		expect(planIn(path.join(folder, ID), 0)).toContain("First");
	});

	test("replaces what a crash left of a copy", async () => {
		fs.mkdirSync(path.join(folder, `${ID}.tmp`, "player-7"), { recursive: true });
		writePlan(memoryFolder(configFile, 0), "Culture");
		snapshots.open(folder);
		await snapshots.take(ID);

		expect(fs.readdirSync(folder)).toEqual([ID]);
		expect(fs.readdirSync(path.join(folder, ID))).toEqual(["player-0"]);
	});

	test("warns when a copy fails, leaves nothing of it, and doesn't tell the game", async () => {
		writePlan(memoryFolder(configFile, 0), "Culture");
		snapshots.open(folder);
		vi.spyOn(fs, "renameSync").mockImplementation(() => {
			throw new Error("EPERM");
		});
		await snapshots.take(ID);

		expect(warned.mock.calls).toEqual([["snapshot_failed", `The agents' memory wasn't copied for the save with checkpoint ID ${ID}: EPERM`, { id: ID, reason: "EPERM" }]]);
		expect(fs.readdirSync(folder)).toEqual([]);
		expect(lines).not.toHaveBeenCalled();
	});

	test("warns about a save that comes before the folder is known", async () => {
		await snapshots.take(ID);

		expect(warned).toHaveBeenCalledOnce();
		expect(warned.mock.calls[0][0]).toBe("snapshot_failed");
	});

	test("keeps the snapshot and warns when the game can't be told", async () => {
		lines.mockRejectedValue(new Error("Disconnected from the tuner"));
		snapshots.open(folder);
		await snapshots.take(ID);

		expect(fs.readdirSync(folder)).toEqual([ID]);
		expect(warned.mock.calls).toEqual([["snapshot_not_kept", "The note of the last memory snapshot failed: Disconnected from the tuner", { id: ID }]]);
	});
});
