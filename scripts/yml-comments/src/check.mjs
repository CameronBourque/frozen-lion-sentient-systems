// Finds yml comments that break the doc path rule in docs/rules/code/lint.md.
// ESLint can't read yml, so this covers the comments in the workflow files.

import { checkBlocks } from "../../comment-rules/src/block-rule.mjs";
import { findDocPathProblems } from "../../comment-rules/src/doc-path-rule.mjs";

// YAML starts a comment at a # that begins the line or follows whitespace.
const COMMENT = /(?:^|\s)#(.*)$/;

// Returns one "file:line: message" per doc path in a comment that breaks the
// rule or block over one line, and the exit code. `docs` says which files
// exist, as checkDocPath describes. `allowed` skips the block rule.
export function checkComments(files, docs, allowed = new Set()) {
	const lines = [];

	for (const [file, text] of Object.entries(files)) {
		const fileLines = text.split(/\r?\n/);
		const spans = [...fileLines.entries()].filter(([, line]) => /^\s*#/.test(line)).map(([index]) => ({ start: index + 1, end: index + 1 }));

		for (const problem of checkBlocks(file, spans, allowed)) lines.push(`${file}:${problem.line}: ${problem.message}`);

		fileLines.forEach((line, index) => {
			const comment = COMMENT.exec(line)?.[1];

			if (comment === undefined) return;

			for (const message of findDocPathProblems(comment, docs)) lines.push(`${file}:${index + 1}: ${message}`);
		});
	}

	return { lines, exitCode: lines.length > 0 ? 1 : 0 };
}
