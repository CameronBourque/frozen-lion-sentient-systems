// The one-line comment rule for every lint check: docs/rules/code/lint.md

import fs from "node:fs";
import path from "node:path";

export const BLOCK_LIMIT = 1;

const ALLOW_LIST = path.resolve(import.meta.dirname, "../long-comments.txt");

// Joins comments on touching lines into blocks.
function blocksOf(spans) {
	const blocks = [];

	for (const span of spans) {
		const last = blocks.at(-1);

		if (last && span.start <= last.end + 1) last.end = span.end;
		else blocks.push({ start: span.start, end: span.end });
	}

	return blocks;
}

export function findLongBlocks(spans) {
	return blocksOf(spans)
		.map((block) => ({ line: block.start, lines: block.end - block.start + 1 }))
		.filter((block) => block.lines > BLOCK_LIMIT)
		.map((block) => ({ line: block.line, message: `comment block is ${block.lines} lines, over ${BLOCK_LIMIT}` }));
}

export function readAllowList(file = ALLOW_LIST) {
	return new Set(fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean));
}

// A listed file must still fail, so the list only shrinks.
export function checkBlocks(file, spans, allowed) {
	const problems = findLongBlocks(spans);

	if (!allowed.has(file)) return problems;
	if (problems.length === 0) return [{ line: 1, message: `${file} passes the one-line comment rule; remove it from scripts/comment-rules/long-comments.txt` }];

	return [];
}
