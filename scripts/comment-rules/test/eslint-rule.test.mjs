// Tests for eslint-rule.mjs: the rule reports comments that break a text rule
// and leaves other comments and code alone.

import path from "node:path";
import { Linter } from "eslint";
import { describe, expect, test } from "vitest";
import commentRules, { docPathsRule, textRulesFor } from "../src/eslint-rule.mjs";

const linter = new Linter();
const config = [
	{
		plugins: { "comment-rules": commentRules },
		rules: { "comment-rules/text-rules": "error" },
	},
];

const lint = (code) => linter.verify(code, config);

describe("comment-rules/text-rules", () => {
	test("reports a line comment, at the comment's position", () => {
		const messages = lint("const a = 1;\n// copied from line 12\n");

		expect(messages).toHaveLength(1);
		expect(messages[0]).toMatchObject({ line: 2, column: 1, message: 'comment names "line 12"; name the function and its file instead' });
	});

	test("reports a block comment", () => {
		const messages = lint("/* see lines 3 to 5 */\nconst a = 1;\n");

		expect(messages).toHaveLength(1);
		expect(messages[0].message).toContain('"lines 3"');
	});

	test("reports every comment that breaks the rule", () => {
		expect(lint("// line 1\nconst a = 1;\n// line 2\n")).toHaveLength(2);
	});

	test("lets through a comment that follows the rules", () => {
		expect(lint("// the first line of the file\nconst a = 1;\n")).toEqual([]);
	});

	test("lets through a comment that opts out with a reason", () => {
		expect(lint("const a = 1;\n// line 12 comment-lint-ignore: quotes an error\n")).toEqual([]);
	});

	test("reports a comment that opts out with no reason", () => {
		expect(lint("const a = 1;\n// line 12 comment-lint-ignore:\n")).toHaveLength(1);
	});

	test("lets through code that names a line number", () => {
		expect(lint('const s = "line 12";\n')).toEqual([]);
	});

	test("reports a block of two line comments, at its first line", () => {
		const messages = lint("const a = 1;\n\n// one\n// two\nconst b = 2;\n");

		expect(messages).toHaveLength(1);
		expect(messages[0]).toMatchObject({ line: 3, message: "comment block is 2 lines, over 1" });
	});

	test("reports a header of two lines after a shebang", () => {
		expect(lint("#!/usr/bin/env node\n// one\n// two\n\nconst a = 1;\n")).toHaveLength(1);
	});

	test("reports a block comment over two lines", () => {
		expect(lint("const a = 1;\n\n/*\n * one\n */\nconst b = 2;\n")[0].message).toBe("comment block is 3 lines, over 1");
	});

	test("lets through one-line comments apart from each other", () => {
		expect(lint("// one\n\n// section\n\nconst a = 1;\n/** two */\nconst b = 2;\n")).toEqual([]);
	});

	test("does not count a comment that follows code on its line", () => {
		expect(lint("const a = 1; // one\n// two\nconst b = 2;\n")).toEqual([]);
	});
});

describe("comment-rules/text-rules with an allow list", () => {
	const root = path.resolve("/repo");
	const listed = new Linter({ cwd: root });
	const listedConfig = [
		{
			plugins: { "comment-rules": { rules: { "text-rules": textRulesFor(new Set(["src/a.js"]), root) } } },
			rules: { "comment-rules/text-rules": "error" },
		},
	];
	const lintAt = (code, file) => listed.verify(code, listedConfig, path.join(root, file));

	test("lets a listed file keep a long block", () => {
		expect(lintAt("// one\n// two\nconst a = 1;\n", "src/a.js")).toEqual([]);
	});

	test("reports a listed file that passes, so it leaves the list", () => {
		expect(lintAt("// one\nconst a = 1;\n", "src/a.js")[0].message).toBe("src/a.js passes the one-line comment rule; remove it from scripts/comment-rules/long-comments.txt");
	});

	test("reports a long block in a file that isn't listed", () => {
		expect(lintAt("// one\n// two\nconst a = 1;\n", "src/b.js")).toHaveLength(1);
	});
});

describe("comment-rules/doc-paths", () => {
	const files = new Set(["docs/findings/game-api.md"]);
	const docLinter = new Linter();
	const docConfig = [
		{
			plugins: { "comment-rules": { rules: { "doc-paths": docPathsRule({ exists: (p) => files.has(p) }) } } },
			rules: { "comment-rules/doc-paths": "error" },
		},
	];
	const lintDocs = (code) => docLinter.verify(code, docConfig);

	test("reports a path that doesn't exist, at the comment's position", () => {
		const messages = lintDocs("const a = 1;\n// see docs/findings/old.md\n");

		expect(messages).toHaveLength(1);
		expect(messages[0]).toMatchObject({ line: 2, column: 1, message: "docs/findings/old.md does not exist" });
	});

	test("reports a path in a block comment", () => {
		expect(lintDocs("/* see docs/findings/old.md */\nconst a = 1;\n")).toHaveLength(1);
	});

	test("lets through a path that exists, a planned path, and code", () => {
		expect(lintDocs("// see docs/findings/game-api.md\n// and docs/reference/tools.md*\nconst s = 'docs/findings/old.md';\n")).toEqual([]);
	});

	test("reports a planned path that exists", () => {
		expect(lintDocs("// see docs/findings/game-api.md*\n")).toHaveLength(1);
	});

	test("is part of the plugin, with the real docs", () => {
		const real = new Linter();
		const config = [{ plugins: { "comment-rules": commentRules }, rules: { "comment-rules/doc-paths": "error" } }];

		expect(real.verify("// see docs/findings/game-api.md\n", config)).toEqual([]);
		expect(real.verify("// see docs/findings/old.md\n", config)).toHaveLength(1);
	});
});
