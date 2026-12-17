// The one-line comment rule for every lint check: docs/rules/code/lint.md

export const BLOCK_LIMIT = 1;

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
