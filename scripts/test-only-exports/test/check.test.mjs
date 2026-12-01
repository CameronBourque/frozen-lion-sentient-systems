// Tests for check.mjs: which imports count as a use, which exports stay, and
// the forms it can't read.

import { describe, expect, test } from "vitest";
import { checkExports } from "../src/check.mjs";

const SEE = "See docs/rules/code.md#lint";

// The problems for a source file a.ts that exports the text, with b.ts
// importing it as the import says.
function check(exported, imported, { users = {}, allowed = {} } = {}) {
	return checkExports({ "src/a.ts": exported, "src/b.ts": imported }, users, allowed).lines;
}

describe("checkExports", () => {
	test("names the file, line, and export that nothing imports, and exits 1", () => {
		const { lines, exitCode } = checkExports({ "src/a.ts": "// a\nexport const UNUSED = 1;\n" }, {}, {});

		expect(lines).toEqual([`src/a.ts:2: No other source file or script imports UNUSED. Test it through a public call and drop the export. ${SEE}`]);
		expect(exitCode).toBe(1);
	});

	test("passes an export that another source file imports, and exits 0", () => {
		expect(checkExports({ "src/a.ts": "export function used() {}", "src/b.ts": "import { used } from \"./a.js\";" }, {}, {})).toEqual({ lines: [], exitCode: 0 });
	});

	test("reads each kind of value export", () => {
		const exported = ["export const A = 1;", "export let B = 1;", "export function c() {}", "export async function d() {}", "export function* e() {}", "export class F {}", "export abstract class G {}", "export enum H {}"].join("\n");

		expect(check(exported, "").map((line) => /imports (\w+)/.exec(line)?.[1])).toEqual(["A", "B", "c", "d", "e", "F", "G", "H"]);
	});

	test("skips types and interfaces", () => {
		expect(check("export type A = string;\nexport interface B {}", "")).toEqual([]);
	});

	test("reads a type import, a renamed import, and a default name before the braces", () => {
		const exported = "export const A = 1;\nexport const B = 1;\nexport const C = 1;";

		expect(check(exported, "import x, { type A, B as Other } from \"./a.js\";\nimport type { C } from \"./a.js\";")).toEqual([]);
	});

	test("reads an import from another folder", () => {
		expect(checkExports({ "src/x/a.ts": "export const A = 1;", "src/y/b.ts": "import { A } from \"../x/a.js\";" }, {}, {}).lines).toEqual([]);
	});

	test("counts an import only from the file that exports the name", () => {
		const checked = { "src/a.ts": "export const SAME = 1;", "src/b.ts": "export const SAME = 2;", "src/c.ts": "import { SAME } from \"./b.js\";" };

		expect(checkExports(checked, {}, {}).lines).toEqual([expect.stringMatching(/^src\/a\.ts:1: .* SAME\./)]);
	});

	test("counts a user file's imports, such as a script's", () => {
		expect(check("export const A = 1;", "", { users: { "scripts/run.ts": "import { A } from \"../src/a.js\";" } })).toEqual([]);
	});

	test("skips a package import, a JSON import, and a side-effect import", () => {
		expect(check("export const A = 1;", [
			"import fs from \"node:fs\";",
			"import packageJson from \"../package.json\" with { type: \"json\" };",
			"import \"./setup.js\";",
			"import { A } from \"./a.js\";",
		].join("\n"))).toEqual([]);
	});

	test("keeps an allowed name, or every name in an allowed file", () => {
		expect(check("export const A = 1;\nexport const B = 1;", "", { allowed: { "src/a.ts": ["A"] } })).toEqual([expect.stringContaining("imports B.")]);
		expect(check("export const A = 1;\nexport const B = 1;", "", { allowed: { "src/a.ts": ["*"] } })).toEqual([]);
	});

	test("fails on an export it can't read", () => {
		expect(check("const a = 1;\nexport { a };", "")).toEqual([`src/a.ts:2: The test-only exports check can't read this export. Export a declaration, such as export const or export function. ${SEE}`]);
		expect(check("export * from \"./b.js\";", "")).toHaveLength(1);
		expect(check("export default 1;", "")).toHaveLength(1);
	});

	test("fails on an import over several lines, and on a dynamic import", () => {
		expect(check("export const A = 1;", "import {\n\tA,\n} from \"./a.js\";")).toEqual([
			`src/b.ts:1: The test-only exports check can't read this import. Write it on one line. ${SEE}`,
			expect.stringContaining("imports A."),
		]);
		expect(check("", "const a = await import(\"./a.js\");")).toEqual([`src/b.ts:1: The test-only exports check can't read a dynamic import. Use a static import on one line. ${SEE}`]);
	});

	test("reads Windows line ends", () => {
		expect(checkExports({ "src/a.ts": "// a\r\nexport const A = 1;\r\n" }, {}, {}).lines).toEqual([expect.stringMatching(/^src\/a\.ts:2: /)]);
	});
});
