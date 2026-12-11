// Comment rules that read only the text of a comment, so the Lua check and the
// ESLint rule for TypeScript share them. docs/rules/code/lint.md has the rules.

import { hasOptOut } from "./opt-out.mjs";

// One entry per rule. find gets the text of one comment and returns a message
// when it breaks the rule, or undefined when it doesn't.
export const TEXT_RULES = [
	{
		name: "line-number",
		// A game update moves line numbers, so a comment names the function.
		find(text) {
			const match = /\blines?\s+\d+/i.exec(text);

			if (match) return `comment names "${match[0]}"; name the function and its file instead`;
		},
	},
	{
		name: "example",
		// Tests hold examples. A phrase that introduces a quoted or code
		// example fails, and one that names a kind of thing stays. A period
		// ends the search, so a later sentence can quote.
		find(text) {
			if (/\b(?:such as|for example|for instance)\b[^."`]*["`]/i.test(text)) return "comment gives an example; write it as a test instead";
		},
	},
	{
		name: "json-shape",
		// The zod schemas hold the JSON shapes, so a comment links to one. An
		// object that opens with a quoted key, a quoted key before a colon,
		// or a brace around two or more bare names reads as a shape.
		find(text) {
			if (/\{\s*"|"[\w-]+"\s*:|\{\s*\w+(?:\s*,\s*\w+)+\s*\}/.test(text)) return "comment holds a data shape; link to the zod schema instead";
		},
	},
];

// Returns the messages of the text rules that a comment breaks. A comment that
// holds "comment-lint-ignore:" and a reason skips them.
export function findText(text) {
	if (hasOptOut(text)) return [];

	return TEXT_RULES.map((rule) => rule.find(text)).filter(Boolean);
}
