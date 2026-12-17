// Comment rules for JavaScript and TypeScript: docs/rules/code/lint.md

import path from "node:path";
import { findDocPathProblems, repoDocs } from "./doc-path-rule.mjs";
import { checkBlocks, readAllowList } from "./block-rule.mjs";
import { findText } from "./text-rules.mjs";

// Returns the line numbers that hold part of a token, which is code.
function codeLinesOf(tokens) {
	const lines = new Set();

	for (const token of tokens) {
		for (let line = token.loc.start.line; line <= token.loc.end.line; line++) lines.add(line);
	}

	return lines;
}

export function textRulesFor(allowed, root) {
	return {
		meta: {
			type: "suggestion",
			schema: [],
			messages: { broken: "{{message}}" },
		},
		create(context) {
			return {
				Program() {
					const comments = context.sourceCode.getAllComments().filter((comment) => comment.type !== "Shebang");

					for (const comment of comments) {
						for (const message of findText(comment.value)) {
							context.report({ loc: comment.loc, messageId: "broken", data: { message } });
						}
					}

					const codeLines = codeLinesOf(context.sourceCode.ast.tokens);
					const fullLine = comments.filter((comment) => {
						for (let line = comment.loc.start.line; line <= comment.loc.end.line; line++) if (codeLines.has(line)) return false;

						return true;
					});
					const spans = fullLine.map((comment) => ({ start: comment.loc.start.line, end: comment.loc.end.line }));
					const file = path.relative(root, context.filename).replaceAll("\\", "/");

					for (const problem of checkBlocks(file, spans, allowed)) {
						context.report({ loc: { line: problem.line, column: 0 }, messageId: "broken", data: { message: problem.message } });
					}
				},
			};
		},
	};
}

// Reports a path to a doc that doesn't exist. `docs` says which files exist.
export function docPathsRule(docs) {
	return {
		meta: {
			type: "problem",
			schema: [],
			messages: { broken: "{{message}}" },
		},
		create(context) {
			return {
				Program() {
					for (const comment of context.sourceCode.getAllComments()) {
						for (const message of findDocPathProblems(comment.value, docs)) {
							context.report({ loc: comment.loc, messageId: "broken", data: { message } });
						}
					}
				},
			};
		},
	};
}

const root = path.resolve(import.meta.dirname, "../../..");

export default { rules: { "text-rules": textRulesFor(readAllowList(), root), "doc-paths": docPathsRule(repoDocs(root)) } };
