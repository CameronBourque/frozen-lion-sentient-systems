// Pattern check: docs/findings/lua/patterns.md

// A line that passes a pattern to a string function, or names one.
const PATTERN_LINE = /\b(?:find|match|gmatch|gsub)\s*\(|\b\w*pattern\w*\s*=/i;
// A quoted string, with its escapes.
const STRING = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g;
// A class after an odd number of percent signs.
const CLASS = /(?<!%)(?:%%)*%([acdlpsuwx])/i;

// A full-line comment holds no pattern.
export function findClasses(line) {
	if (/^\s*--/.test(line) || !PATTERN_LINE.test(line)) return [];

	const classes = [];

	for (const match of line.matchAll(STRING)) {
		const found = (match[1] ?? match[2]).match(CLASS);

		if (found) classes.push(found[1]);
	}

	return classes;
}

// Returns one "file:line: message" per class in a pattern, and the exit code.
export function checkPatterns(files) {
	const lines = [];

	for (const [file, text] of Object.entries(files)) {
		text.split(/\r?\n/).forEach((line, index) => {
			for (const letter of findClasses(line)) {
				lines.push(`${file}:${index + 1}: %${letter} matches by the game's code page and splits UTF-8 text. Use a set from SENTIENTSYSTEMS_CHARS. See docs/findings/lua/patterns.md`);
			}
		});
	}

	return { lines, exitCode: lines.length > 0 ? 1 : 0 };
}
