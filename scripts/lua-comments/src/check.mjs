// Lua comment check: docs/rules/code/lint.md

import { findDocPathProblems } from "../../comment-rules/src/doc-path-rule.mjs";
import { findLongBlocks } from "../../comment-rules/src/block-rule.mjs";
import { findText } from "../../comment-rules/src/text-rules.mjs";

// The same limit as the comments option of max-len in eslint.config.js.
export const LIMIT = 80;
// The same tab width as the tabWidth option of max-len.
const TAB_WIDTH = 4;

// A tab counts as TAB_WIDTH, and a character as 1 whatever its bytes.
export function width(line) {
	return [...line.replaceAll("\t", " ".repeat(TAB_WIDTH))].length;
}

export const RULES = [
	{
		name: "line-width",
		find(line, limit) {
			const columns = width(line);

			if (columns > limit) return `comment is ${columns} columns, over ${limit}`;
		},
	},
];

// Returns the line spans of the full-line comments, for the block rule.
function commentSpans(lines) {
	return [...lines.entries()].filter(([, line]) => /^\s*--/.test(line)).map(([index]) => ({ start: index + 1, end: index + 1 }));
}

// A comment after code on the same line isn't checked.
export function checkComments(files, limit = LIMIT, docs = undefined) {
	const lines = [];

	for (const [file, text] of Object.entries(files)) {
		const fileLines = text.split(/\r?\n/);

		for (const problem of findLongBlocks(commentSpans(fileLines))) lines.push(`${file}:${problem.line}: ${problem.message}`);

		fileLines.forEach((line, index) => {
			if (!/^\s*--/.test(line)) return;

			const messages = [...RULES.map((rule) => rule.find(line, limit)), ...findText(line), ...(docs ? findDocPathProblems(line, docs) : [])];

			for (const message of messages.filter(Boolean)) lines.push(`${file}:${index + 1}: ${message}`);
		});
	}

	return { lines, exitCode: lines.length > 0 ? 1 : 0 };
}
