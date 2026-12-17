// Text rules for Lua and TypeScript: docs/rules/code/lint.md

import { hasOptOut } from "./opt-out.mjs";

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
		// A period ends the search, so a later sentence can quote.
		find(text) {
			if (/\b(?:such as|for example|for instance)\b[^."`]*["`]/i.test(text)) return "comment gives an example; write it as a test instead";
		},
	},
	{
		name: "json-shape",
		// A shape is a quoted key, or braces around two or more bare names.
		find(text) {
			if (/\{\s*"|"[\w-]+"\s*:|\{\s*\w+(?:\s*,\s*\w+)+\s*\}/.test(text)) return "comment holds a data shape; link to the zod schema instead";
		},
	},
];

export function findText(text) {
	if (hasOptOut(text)) return [];

	return TEXT_RULES.map((rule) => rule.find(text)).filter(Boolean);
}
