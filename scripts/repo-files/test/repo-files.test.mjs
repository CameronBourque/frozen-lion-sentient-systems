// Tests for repo-files.mjs: listing and reading the files of a scratch git
// repo, and printing a check's result.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readRepoFiles, report } from "../src/repo-files.mjs";

describe("readRepoFiles", () => {
	let root;

	const git = (...args) => execFileSync("git", args, { cwd: root });

	const write = (p, text) => {
		fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
		fs.writeFileSync(path.join(root, p), text);
	};

	beforeAll(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), "repo-files-"));
		git("init", "--quiet");
		write(".gitignore", "ignored.md\n");
		write("a.md", "staged");
		write("gone.md", "deleted");
		git("add", "a.md", "gone.md");
		fs.rmSync(path.join(root, "gone.md"));
		write("b.lua", "untracked");
		write("Test/c.lua", "a test");
		write("ignored.md", "ignored");
	});

	afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

	test("reads staged and untracked files, and skips ignored and deleted ones", () => {
		expect(readRepoFiles([], { root })).toEqual({
			".gitignore": "ignored.md\n",
			"a.md": "staged",
			"b.lua": "untracked",
			"Test/c.lua": "a test",
		});
	});

	test("lists only the files that match a pattern", () => {
		expect(readRepoFiles(["*.lua"], { root })).toEqual({ "b.lua": "untracked", "Test/c.lua": "a test" });
	});

	test("drops the paths that keep rejects", () => {
		expect(readRepoFiles(["*.lua"], { root, keep: (p) => !p.startsWith("Test/") })).toEqual({ "b.lua": "untracked" });
	});

	test("maps the paths that readIf rejects to null", () => {
		expect(readRepoFiles(["*.md", "*.lua"], { root, readIf: (p) => p.endsWith(".md") })).toEqual({
			"a.md": "staged",
			"b.lua": null,
			"Test/c.lua": null,
		});
	});

	test("reads this repo by default", () => {
		expect(Object.keys(readRepoFiles(["package.json"]))).toEqual(["package.json"]);
	});
});

describe("report", () => {
	test("prints each line and sets the exit code", () => {
		const printed = [];
		const proc = {};

		report({ lines: ["a.md:1: one", "a.md:2: two"], exitCode: 1 }, { log: (line) => printed.push(line), proc });

		expect(printed).toEqual(["a.md:1: one", "a.md:2: two"]);
		expect(proc.exitCode).toBe(1);
	});
});
