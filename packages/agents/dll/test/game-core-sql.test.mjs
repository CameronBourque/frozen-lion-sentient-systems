// The SQL that names the DLL: docs/design/agents/dll/loading.md#the-way-in

import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

const dll = path.resolve(import.meta.dirname, "..");
const sql = readFileSync(path.join(dll, "SentientSystemsAgents_GameCore.sql"), "utf8");
const cmake = readFileSync(path.join(dll, "CMakeLists.txt"), "utf8");
const modinfo = readFileSync(path.join(dll, "../mod/SentientSystemsAgents.modinfo"), "utf8");

const base = { GameCore: "Base", DllPrefix: "GameCore_Base", PackageId: "" };
const gameRow = { GameCore: "Expansion2", DllPrefix: "GameCore_XP2", PackageId: "game" };
const otherRow = { GameCore: "Expansion2", DllPrefix: "GameCore_Other", PackageId: "other" };
const ourRow = { GameCore: "Expansion2", DllPrefix: "GameCore_XP2_SentientSystems", PackageId: "A650D0FD-3418-4B54-8FC1-9B1DD42ECC89" };

function open(...rows) {
	const db = new DatabaseSync(":memory:");

	db.exec("CREATE TABLE GameCores (GameCore TEXT PRIMARY KEY, DllPrefix TEXT, PackageId TEXT)");

	for (const row of rows) db.prepare("INSERT INTO GameCores VALUES (?, ?, ?)").run(row.GameCore, row.DllPrefix, row.PackageId);

	return db;
}

const gameCores = (db) => db.prepare("SELECT * FROM GameCores ORDER BY GameCore").all().map((row) => ({ ...row }));
const saved = (db) => db.prepare("SELECT * FROM SentientSystemsNextDll").all().map((row) => ({ ...row }));

test("names our DLL for Gathering Storm only", () => {
	const db = open(base, gameRow);

	db.exec(sql);
	expect(gameCores(db)).toEqual([base, ourRow]);
});

test.each([gameRow, otherRow])("saves the row of $PackageId", (row) => {
	const db = open(row);

	db.exec(sql);
	expect(saved(db)).toEqual([{ DllPrefix: row.DllPrefix, PackageId: row.PackageId }]);
});

test("keeps the saved row when it runs again", () => {
	const db = open(otherRow);

	db.exec(sql);
	db.exec(sql);
	expect(gameCores(db)).toEqual([ourRow]);
	expect(saved(db)).toEqual([{ DllPrefix: "GameCore_Other", PackageId: "other" }]);
});

test("replaces the saved row when another mod changed the row since", () => {
	const db = open(gameRow);

	db.exec(sql);
	db.exec("UPDATE GameCores SET DllPrefix = 'GameCore_Other', PackageId = 'other'");
	db.exec(sql);
	expect(saved(db)).toEqual([{ DllPrefix: "GameCore_Other", PackageId: "other" }]);
});

test("changes nothing without Gathering Storm", () => {
	const db = open(base);

	db.exec(sql);
	expect(gameCores(db)).toEqual([base]);
	expect(saved(db)).toEqual([]);
});

test("lists the local game DLL that the build writes and our DLL loads", () => {
	const source = readFileSync(path.join(dll, "src/local-game.h"), "utf8");

	expect(cmake).toContain("OUTPUT_NAME SentientSystemsLocalGame\n");
	expect(source).toContain('L"SentientSystemsLocalGame.dll"');
	expect(modinfo).toContain("<File>Binaries/Win64/SentientSystemsLocalGame.dll</File>");
});

test("names the DLL that the build writes and the mod that holds it", () => {
	expect(cmake).toContain(`OUTPUT_NAME ${ourRow.DllPrefix}_FinalRelease\n`);
	expect(modinfo).toContain(`<Mod id="${ourRow.PackageId}"`);
	expect(modinfo).toContain(`<File>Binaries/Win64/${ourRow.DllPrefix}_FinalRelease.dll</File>`);
});
