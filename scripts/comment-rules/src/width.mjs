// Comment width: docs/rules/code/lint.md

// The same limit as the comments option of max-len in eslint.config.js.
export const LIMIT = 80;
// The same tab width as the tabWidth option of max-len.
const TAB_WIDTH = 4;

// A tab counts as TAB_WIDTH, and a character as 1 whatever its bytes.
export function width(line) {
	return [...line.replaceAll("\t", " ".repeat(TAB_WIDTH))].length;
}
