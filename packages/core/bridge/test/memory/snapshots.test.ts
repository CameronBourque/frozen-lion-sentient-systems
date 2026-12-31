// Tests: docs/design/memory.md#snapshots

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { chooseSnapshotFolder } from "../../src/memory/snapshots.js";

let root: string;
let configFile: string;
let fallback: string;

beforeEach(() => {
	root = fs.mkdtempSync(path.join(os.tmpdir(), "snapshots-"));
	configFile = path.join(root, "bridge", "sentient-systems.yaml");
	fallback = path.join(root, "bridge", "memory", "checkpoints");
});

afterEach(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe("chooseSnapshotFolder", () => {
	test("makes the core mod's folder, and leaves nothing in it", () => {
		const folder = path.join(root, "Saves", "Sentient Systems", "Memory");

		expect(chooseSnapshotFolder(folder.replaceAll("\\", "/"), configFile)).toEqual({ folder });
		expect(fs.readdirSync(folder)).toEqual([]);
	});

	test("keeps the snapshots that are in the folder", () => {
		const snapshot = path.join(root, "Memory", "6b360172-0000-8000-8000-000000000000");

		fs.mkdirSync(snapshot, { recursive: true });

		expect(chooseSnapshotFolder(path.dirname(snapshot), configFile)).toEqual({ folder: path.dirname(snapshot) });
		expect(fs.existsSync(snapshot)).toBe(true);
	});

	test("falls back beside the config file when the game gives no path", () => {
		expect(chooseSnapshotFolder(undefined, configFile)).toEqual({
			folder: fallback,
			warning: `The game gave no path for its saves, so memory snapshots go to ${fallback}. A copy of your saves won't hold the agents' memory`,
		});
	});

	test("falls back beside the config file when it can't write to the folder", () => {
		const file = path.join(root, "Saves");

		fs.writeFileSync(file, "not a folder");

		const chosen = chooseSnapshotFolder(path.join(file, "Memory"), configFile);

		expect(chosen.folder).toBe(fallback);
		expect(chosen.warning).toContain(`The bridge can't write to ${path.join(file, "Memory")} (`);
	});
});
