// Slash comment check, for // and /* */ comments: docs/rules/code/lint.md

import { findDocPathProblems } from "../../comment-rules/src/doc-path-rule.mjs";
import { findLongBlocks } from "../../comment-rules/src/block-rule.mjs";
import { findText } from "../../comment-rules/src/text-rules.mjs";
import { LIMIT, width } from "../../comment-rules/src/width.mjs";

// A /* */ comment counts only when nothing follows it on its last line.
export function findComments(fileLines) {
	const comments = [];

	for (let index = 0; index < fileLines.length; index++) {
		const line = fileLines[index];

		if (/^\s*\/\//.test(line)) comments.push({ start: index + 1, end: index + 1, text: line.replace(/^\s*\/\/+/, "") });
		else if (/^\s*\/\*/.test(line)) {
			let end = index;

			while (end < fileLines.length && !fileLines[end].includes("*/")) end++;
			if (end === fileLines.length || !/\*\/\s*$/.test(fileLines[end])) continue;

			const text = fileLines.slice(index, end + 1).join(" ").replace(/^\s*\/\*/, "").replace(/\*\/\s*$/, "");

			comments.push({ start: index + 1, end: end + 1, text });
			index = end;
		}
	}

	return comments;
}

export function checkComments(files, docs) {
	const lines = [];

	for (const [file, text] of Object.entries(files)) {
		const fileLines = text.split(/\r?\n/);
		const comments = findComments(fileLines);

		for (const problem of findLongBlocks(comments)) lines.push(`${file}:${problem.line}: ${problem.message}`);

		for (const comment of comments) {
			const columns = width(fileLines[comment.start - 1]);
			const messages = [...findText(comment.text), ...findDocPathProblems(comment.text, docs)];

			if (columns > LIMIT) messages.unshift(`comment is ${columns} columns, over ${LIMIT}`);
			for (const message of messages) lines.push(`${file}:${comment.start}: ${message}`);
		}
	}

	return { lines, exitCode: lines.length > 0 ? 1 : 0 };
}
