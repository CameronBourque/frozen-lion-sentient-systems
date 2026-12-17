// Hash comment check, for # comments: docs/rules/code/lint.md

import { findLongBlocks } from "../../comment-rules/src/block-rule.mjs";
import { findDocPathProblems } from "../../comment-rules/src/doc-path-rule.mjs";

// YAML starts a comment at a # that begins the line or follows whitespace.
const COMMENT = /(?:^|\s)#(.*)$/;

export function checkComments(files, docs) {
	const lines = [];

	for (const [file, text] of Object.entries(files)) {
		const fileLines = text.split(/\r?\n/);
		const spans = [...fileLines.entries()].filter(([, line]) => /^\s*#/.test(line)).map(([index]) => ({ start: index + 1, end: index + 1 }));

		for (const problem of findLongBlocks(spans)) lines.push(`${file}:${problem.line}: ${problem.message}`);

		fileLines.forEach((line, index) => {
			const comment = COMMENT.exec(line)?.[1];

			if (comment === undefined) return;

			for (const message of findDocPathProblems(comment, docs)) lines.push(`${file}:${index + 1}: ${message}`);
		});
	}

	return { lines, exitCode: lines.length > 0 ? 1 : 0 };
}
