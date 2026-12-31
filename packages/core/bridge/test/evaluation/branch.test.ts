// Tests: docs/design/evaluation/branch.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { gameSnapshotTurns, measureGame } from "../../src/evaluation/measures.js";
import { type GameData, listCheckpoints, readGame } from "../../src/evaluation/read-game.js";
import { measureReliability } from "../../src/evaluation/reliability.js";
import { measureStateSize } from "../../src/evaluation/state-size.js";
import { lines, logLine, metricsLine } from "./game-lines.js";

const PLAYER = 3;

let folder: string;
let files = 0;

beforeEach(() => {
	folder = fs.mkdtempSync(path.join(os.tmpdir(), "branch-"));
	files = 0;
});

afterEach(() => {
	fs.rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
});

// Each file starts an hour after the last one.
function writeFile(log: string[], metrics: string[]): void {
	const name = String(files);
	const time = new Date(files * 3_600_000).toISOString();

	files += 1;
	fs.writeFileSync(path.join(folder, `${name}.log`), lines(JSON.stringify({ time, event: "started" }), ...log));
	fs.writeFileSync(path.join(folder, `${name}.metrics.jsonl`), lines(...metrics));
}

function read(at?: string): GameData {
	const result = readGame([folder], at);

	if (!result.ok) {
		throw new Error(result.error);
	}

	return result.game;
}

function checkpoint(id: string, ...before: string[]): string {
	return logLine("checkpoint", { id, before });
}

function played(turn: number, stateBytes = 100): string[] {
	return [
		logLine("state_size", { player: PLAYER, turn, stateBytes, messageBytes: stateBytes, sections: [] }),
		logLine("turn_ended", { player: PLAYER, turn }),
	];
}

function startScores({ metrics }: GameData): unknown[] {
	return [...(metrics ?? [])].map(([turn, { start }]) => [turn, start?.get(PLAYER)?.score]);
}

const turnsFrom = (first: number, last: number): number[] => Array.from({ length: last - first + 1 }, (_, index) => first + index);

// Turn n is played with ID "a<n>", and a save ends it.
function firstTry(last: number): void {
	const turns = turnsFrom(1, last);

	writeFile(
		[checkpoint("a1"), ...turns.flatMap((turn) => [...played(turn), checkpoint(`a${turn + 1}`, `a${turn}`)])],
		turns.map((turn) => metricsLine(turn, PLAYER, turn, { checkpoint: `a${turn}` })),
	);
}

test("counts only the turns of the branch that finished, after a load of an earlier save", () => {
	const second = turnsFrom(11, 15);

	firstTry(20);
	writeFile(
		[checkpoint("b", "a10"), ...second.flatMap((turn) => played(turn, 500))],
		[
			...second.map((turn) => metricsLine(turn, PLAYER, 100 + turn, { checkpoint: "b" })),
			metricsLine(15, PLAYER, 200, { checkpoint: "b", point: "final" }),
		],
	);

	const game = read();
	const [agent] = game.agents;

	expect(startScores(game)).toEqual([...turnsFrom(1, 10).map((turn) => [turn, turn]), ...second.map((turn) => [turn, 100 + turn])]);
	expect(gameSnapshotTurns(game)).toEqual([10, 15]);
	expect(measureGame(game, agent).map(({ measures }) => measures.cities)).not.toContain(null);
	expect([...measureStateSize(game, agent).snapshots].map(([turn, { bytes }]) => [turn, bytes])).toEqual([[10, 100], [15, 500]]);
	// The agent played the undone turns too.
	expect(measureReliability(game, agent).game.turnsEnded).toBe(20);
	expect(game.warnings).toEqual([]);
});

test("follows a branch of a branch, and the saves that the bridge missed", () => {
	writeFile([checkpoint("a1"), ...played(1), checkpoint("a2", "a1"), ...played(2)], [metricsLine(1, PLAYER, 1, { checkpoint: "a1" }), metricsLine(2, PLAYER, 2, { checkpoint: "a2" })]);
	writeFile([checkpoint("b1", "a1"), ...played(2)], [metricsLine(2, PLAYER, 12, { checkpoint: "b1" })]);
	writeFile([checkpoint("b4", "a1", "b1", "b2", "b3"), ...played(3)], [metricsLine(3, PLAYER, 13, { checkpoint: "b4" })]);
	writeFile([checkpoint("c1", "b3"), ...played(3)], [metricsLine(3, PLAYER, 23, { checkpoint: "c1" })]);

	expect(startScores(read())).toEqual([[1, 1], [2, 12], [3, 23]]);
});

test("keeps a turn's first start write and its last final write on the branch", () => {
	writeFile(
		[checkpoint("a1"), ...played(1)],
		[metricsLine(1, PLAYER, 1, { checkpoint: "a1" }), metricsLine(1, PLAYER, 5, { checkpoint: "a1", point: "final" })],
	);
	writeFile(
		[checkpoint("b1", "a1"), ...played(1, 500)],
		[metricsLine(1, PLAYER, 4, { checkpoint: "b1" }), metricsLine(1, PLAYER, 9, { checkpoint: "b1", point: "final" })],
	);

	const game = read();

	expect(startScores(game)).toEqual([[1, 1]]);
	expect(game.metrics?.get(1)?.final?.get(PLAYER)?.score).toBe(9);
	expect(measureStateSize(game, game.agents[0]).snapshots.get(1)?.bytes).toBe(100);
});

test("reads a loaded turn's new lines when its save came before the first ones", () => {
	writeFile(
		[checkpoint("a1"), ...played(1), checkpoint("a2", "a1"), ...played(2)],
		[metricsLine(1, PLAYER, 1, { checkpoint: "a1" }), metricsLine(2, PLAYER, 2, { checkpoint: "a2" })],
	);
	// A load of turn 2's autosave, which has the ID a1.
	writeFile([checkpoint("b1", "a1"), ...played(2)], [metricsLine(2, PLAYER, 12, { checkpoint: "b1" })]);

	expect(startScores(read())).toEqual([[1, 1], [2, 12]]);
});

const WIN = { point: "final", ending: { victory: "VICTORY_CULTURE", won: true } } as const;

// Turns 1 and 2, with a save after the first and a win on the second.
function writeWin(...after: string[]): void {
	writeFile(
		[checkpoint("a1"), ...played(1), checkpoint("a2", "a1"), ...played(2), checkpoint("a3", "a2"), ...after],
		[metricsLine(1, PLAYER, 1, { checkpoint: "a1" }), metricsLine(2, PLAYER, 2, { checkpoint: "a2" }), metricsLine(2, PLAYER, 50, { checkpoint: "a2", ...WIN })],
	);
}

test("keeps a win after a load of an earlier save", () => {
	writeWin();
	writeFile([checkpoint("b1", "a1"), ...played(2), ...played(3)], [metricsLine(2, PLAYER, 12, { checkpoint: "b1" }), metricsLine(3, PLAYER, 13, { checkpoint: "b1" })]);

	const game = read();

	expect(startScores(game)).toEqual([[1, 1], [2, 2]]);
	expect(gameSnapshotTurns(game)).toEqual([2]);
	expect(game.metrics?.get(2)?.final?.get(PLAYER)?.score).toBe(50);
	expect(game.warnings).toEqual(["The report ends at the win on turn 2, and leaves out the turns that were played after it. Run with --at latest to end at the last turn played"]);
});

test("leaves out the turns played on after a win", () => {
	writeWin(...played(3));
	writeFile([checkpoint("a3")], [metricsLine(3, PLAYER, 3, { checkpoint: "a3" })]);

	expect(gameSnapshotTurns(read())).toEqual([2]);
});

test("goes back from the last win over an earlier one", () => {
	writeWin(...played(3), checkpoint("a4", "a3"));
	writeFile([checkpoint("a4", "a3")], [metricsLine(3, PLAYER, 3, { checkpoint: "a3" }), metricsLine(3, PLAYER, 60, { checkpoint: "a3", ...WIN })]);

	const game = read();

	expect(startScores(game)).toEqual([[1, 1], [2, 2], [3, 3]]);
	expect(game.metrics?.get(3)?.final?.get(PLAYER)?.score).toBe(60);
	expect(game.warnings).toEqual([]);
});

// A win on turn 2, then turns 2 and 3 again from the save before it.
function writeReplay(): void {
	writeWin(...played(3), checkpoint("a4", "a3"));
	writeFile([checkpoint("b1", "a1"), ...played(2), ...played(3)], [metricsLine(2, PLAYER, 12, { checkpoint: "b1" }), metricsLine(3, PLAYER, 13, { checkpoint: "b1" })]);
	// Loaded and left before a turn.
	writeFile([checkpoint("c1", "a1")], []);
}

test("lists each checkpoint that a report can end at, with its kind and last turn", () => {
	writeReplay();

	const result = listCheckpoints([folder]);

	expect(result.ok && result.checkpoints.map(({ id, kind, turn }) => [id, kind, turn])).toEqual([["a1", "save", 1], ["a2", "win", 2], ["a3", "save", 2], ["b1", "unsaved", 3]]);
	expect(listCheckpoints([path.join(folder, "none.log")]).ok).toBe(false);
});

test("ends at the checkpoint that is named: a save, a win, or play that nobody saved", () => {
	writeReplay();

	expect(startScores(read("a1"))).toEqual([[1, 1]]);
	expect(gameSnapshotTurns(read("a1"))).toEqual([1]);
	expect(startScores(read("a2"))).toEqual([[1, 1], [2, 2]]);
	expect(startScores(read("b1"))).toEqual([[1, 1], [2, 12], [3, 13]]);
	expect(read("b1").warnings).toEqual([]);
});

test("ends at the last turn played when latest is named, whatever was won before", () => {
	writeReplay();

	expect(startScores(read("latest"))).toEqual([[1, 1], [2, 12], [3, 13]]);
});

test("fails on a checkpoint that the game doesn't have, or that no turn leads to", () => {
	writeReplay();

	for (const id of ["other", "a4"]) {
		expect(readGame([folder], id)).toEqual({ ok: false, error: `The game has no checkpoint ${id} with turns to measure. Run with --list to see the ones it has` });
	}
});

test("reads the turns from before the IDs by their latest write, and warns", () => {
	writeFile([...played(1), ...played(2), ...played(3)], [metricsLine(1, PLAYER, 1), metricsLine(2, PLAYER, 2), metricsLine(3, PLAYER, 3)]);
	writeFile([...played(2)], [metricsLine(2, PLAYER, 12)]);
	writeFile([checkpoint("a1"), ...played(3)], [metricsLine(3, PLAYER, 13, { checkpoint: "a1" })]);

	const game = read();

	expect(startScores(game)).toEqual([[1, 1], [2, 12], [3, 13]]);
	expect(game.warnings).toEqual(["The checkpoint IDs go back only to turn 3, so the turns before it may include some that a load undid"]);
});

test("reads a game with no IDs by the latest write of each turn", () => {
	writeFile([...played(1), ...played(2), ...played(3)], [metricsLine(1, PLAYER, 1), metricsLine(2, PLAYER, 2), metricsLine(3, PLAYER, 3)]);
	writeFile([...played(2)], [metricsLine(2, PLAYER, 12)]);

	const game = read();

	expect(startScores(game)).toEqual([[1, 1], [2, 12], [3, 3]]);
	expect(gameSnapshotTurns(game)).toEqual([3]);
	expect(game.warnings).toEqual([]);
});

test("leaves out a turn that ended before its file named an ID", () => {
	writeFile([checkpoint("a1"), ...played(1), checkpoint("a2", "a1"), ...played(2)], [metricsLine(1, PLAYER, 1, { checkpoint: "a1" })]);
	writeFile([...played(5), checkpoint("b1", "a1"), ...played(2)], [metricsLine(2, PLAYER, 12, { checkpoint: "b1" })]);

	expect(gameSnapshotTurns(read())).toEqual([2]);
});

test("stops at an ID that a damaged log names twice", () => {
	writeFile([checkpoint("a2", "a1"), checkpoint("a1", "a2"), ...played(1)], [metricsLine(1, PLAYER, 1, { checkpoint: "a1" })]);

	expect(startScores(read())).toEqual([[1, 1]]);
});
