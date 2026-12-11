// Finds Lua comments that break the rules in docs/rules/code/comments.md.
// ESLint checks the TypeScript and JavaScript comments, and the CI lint job has
// no Lua tool, so this covers the Lua ones.

import { findDocPathProblems } from "../../comment-rules/src/doc-path-rule.mjs";
import { checkHeader } from "../../comment-rules/src/header-rule.mjs";
import { findStandalone } from "../../comment-rules/src/standalone-rule.mjs";
import { findText } from "../../comment-rules/src/text-rules.mjs";

// The same limit as the comments option of max-len in eslint.config.js.
export const LIMIT = 80;
// The same tab width as the tabWidth option of max-len.
const TAB_WIDTH = 4;

// Returns the width of a line in columns. A tab counts as TAB_WIDTH and a
// character as 1, however many bytes it takes.
export function width(line) {
	return [...line.replaceAll("\t", " ".repeat(TAB_WIDTH))].length;
}

// One entry per rule. find gets a full-line comment and the column limit, and
// returns a message when the comment breaks the rule, or undefined when it
// doesn't. The text rules are shared with the ESLint rule for TypeScript, and
// run through findText.
export const RULES = [
	{
		name: "line-width",
		find(line, limit) {
			const columns = width(line);

			if (columns > limit) return `comment is ${columns} columns, over ${limit}`;
		},
	},
];

// Returns the line spans of the full-line comments that come before the first
// code in a file, for the header rule.
function leadingComments(lines) {
	const spans = [];

	for (const [index, line] of lines.entries()) {
		if (/^\s*--/.test(line)) spans.push({ start: index + 1, end: index + 1 });
		else if (line.trim() !== "") break;
	}

	return spans;
}

// Returns the full-line comments of a file as line spans with their text, and
// the line numbers that hold code, for the stray comment rule.
function commentsAndCode(lines) {
	const spans = [];
	const codeLines = new Set();

	for (const [index, line] of lines.entries()) {
		if (/^\s*--/.test(line)) spans.push({ start: index + 1, end: index + 1, text: line });
		else if (line.trim() !== "") codeLines.add(index + 1);
	}

	return { spans, codeLines };
}

// Returns one "file:line: message" per problem in a full-line comment or file
// header, and the exit code. A comment after code on the same line isn't
// checked. `docs` says which files exist, for the doc path rule, which is
// skipped without it.
export function checkComments(files, limit = LIMIT, docs = undefined) {
	const lines = [];

	for (const [file, text] of Object.entries(files)) {
		const fileLines = text.split(/\r?\n/);
		const header = checkHeader(leadingComments(fileLines));

		if (header) lines.push(`${file}:${header.line}: ${header.message}`);

		const { spans, codeLines } = commentsAndCode(fileLines);

		for (const problem of findStandalone(spans, codeLines)) lines.push(`${file}:${problem.line}: ${problem.message}`);

		fileLines.forEach((line, index) => {
			if (!/^\s*--/.test(line)) return;

			const messages = [...RULES.map((rule) => rule.find(line, limit)), ...findText(line), ...(docs ? findDocPathProblems(line, docs) : [])];

			for (const message of messages.filter(Boolean)) lines.push(`${file}:${index + 1}: ${message}`);
		});
	}

	return { lines, exitCode: lines.length > 0 ? 1 : 0 };
}
