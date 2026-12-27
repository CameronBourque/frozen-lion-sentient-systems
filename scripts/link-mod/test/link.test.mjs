// Off Windows, Node makes a symlink in place of a junction, so CI runs these.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { gameFolder, linkMods, samePath, unlinkMods } from "../src/link.mjs";

let root, documents, target, folder, link, mods;

beforeEach(() => {
	root = fs.mkdtempSync(path.join(os.tmpdir(), "link-mod-"));
	documents = path.join(root, "Documents");
	target = path.join(root, "mod");
	folder = path.join(gameFolder(documents), "Mods");
	link = path.join(folder, "First");
	mods = [{ name: "First", target }];
	fs.mkdirSync(target);
	fs.mkdirSync(gameFolder(documents), { recursive: true });
});

afterEach(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe("samePath", () => {
	test("on Windows, ignores case and a trailing separator", () => {
		expect(samePath("C:\\Users\\A\\mod\\", "c:\\users\\a\\mod", "win32")).toBe(true);
	});

	test("on Windows, tells different folders apart", () => {
		expect(samePath("C:\\a\\mod", "C:\\b\\mod", "win32")).toBe(false);
	});

	test("elsewhere, keeps case", () => {
		expect(samePath("/a/Mod", "/a/mod", "linux")).toBe(false);
		expect(samePath("/a/mod/", "/a/mod", "linux")).toBe(true);
	});
});

describe("linkMods", () => {
	test("makes the Mods folder and links the mod", () => {
		expect(linkMods({ documents, mods })).toEqual({ lines: [`Linked ${link} to ${target}.`], exitCode: 0 });
		expect(fs.realpathSync(link)).toBe(fs.realpathSync(target));
	});

	test("links into a Mods folder that exists", () => {
		fs.mkdirSync(folder);

		expect(linkMods({ documents, mods }).exitCode).toBe(0);
	});

	test("stops when the game folder is missing", () => {
		fs.rmSync(gameFolder(documents), { recursive: true });

		expect(linkMods({ documents, mods })).toEqual({ lines: [`${gameFolder(documents)} doesn't exist. Start the game once, then run this again.`], exitCode: 1 });
		expect(fs.existsSync(folder)).toBe(false);
	});

	test("a second run says the link is in place and exits 0", () => {
		linkMods({ documents, mods });

		expect(linkMods({ documents, mods })).toEqual({ lines: [`${link} already links to ${target}.`], exitCode: 0 });
	});

	test("leaves a link to another folder alone", () => {
		const other = path.join(root, "other");

		fs.mkdirSync(other);
		linkMods({ documents, mods: [{ name: "First", target: other }] });

		expect(linkMods({ documents, mods }).exitCode).toBe(1);
		expect(fs.realpathSync(link)).toBe(fs.realpathSync(other));
	});

	test("leaves a real folder alone", () => {
		fs.mkdirSync(link, { recursive: true });

		expect(linkMods({ documents, mods })).toEqual({ lines: [`${link} is a real folder, not a link. Not changing it.`], exitCode: 1 });
		expect(fs.lstatSync(link).isSymbolicLink()).toBe(false);
	});
});

describe("unlinkMods", () => {
	test("removes the link and keeps the mod folder", () => {
		fs.writeFileSync(path.join(target, "file.txt"), "kept");
		linkMods({ documents, mods });

		expect(unlinkMods({ documents, mods })).toEqual({ lines: [`Removed ${link}.`], exitCode: 0 });
		expect(fs.existsSync(link)).toBe(false);
		expect(fs.readFileSync(path.join(target, "file.txt"), "utf8")).toBe("kept");
	});

	test("exits 0 when there is no link", () => {
		expect(unlinkMods({ documents, mods })).toEqual({ lines: [`${link} doesn't exist. Nothing to remove.`], exitCode: 0 });
	});

	test("leaves a real folder alone", () => {
		fs.mkdirSync(link, { recursive: true });

		expect(unlinkMods({ documents, mods })).toEqual({ lines: [`${link} is a real folder, not a link. Not removing it.`], exitCode: 1 });
		expect(fs.existsSync(link)).toBe(true);
	});
});

describe("two mods", () => {
	let second;

	beforeEach(() => {
		const secondTarget = path.join(root, "second");

		fs.mkdirSync(secondTarget);
		second = path.join(folder, "Second");
		mods.push({ name: "Second", target: secondTarget });
	});

	test("links and removes both", () => {
		expect(linkMods({ documents, mods })).toEqual({ lines: [`Linked ${link} to ${target}.`, `Linked ${second} to ${mods[1].target}.`], exitCode: 0 });
		expect(fs.realpathSync(second)).toBe(fs.realpathSync(mods[1].target));

		expect(unlinkMods({ documents, mods })).toEqual({ lines: [`Removed ${link}.`, `Removed ${second}.`], exitCode: 0 });
		expect(fs.readdirSync(folder)).toEqual([]);
	});

	test("links the second when the first can't be, and exits 1", () => {
		fs.mkdirSync(link, { recursive: true });

		expect(linkMods({ documents, mods }).exitCode).toBe(1);
		expect(fs.realpathSync(second)).toBe(fs.realpathSync(mods[1].target));
	});

	test("removes the second when the first can't be, and exits 1", () => {
		linkMods({ documents, mods: [mods[1]] });
		fs.mkdirSync(link);

		expect(unlinkMods({ documents, mods }).exitCode).toBe(1);
		expect(fs.readdirSync(folder)).toEqual(["First"]);
	});

	test("says once that the game folder is missing", () => {
		fs.rmSync(gameFolder(documents), { recursive: true });

		expect(linkMods({ documents, mods }).lines).toHaveLength(1);
	});
});
