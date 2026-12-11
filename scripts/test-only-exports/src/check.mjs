// Finds exports in the bridge's source that no other source file or script
// imports, and the import and export forms its regexes can't read.
// docs/rules/code/lint.md has the rule.

import path from "node:path";

// A value export. Types aren't checked, because they only describe a public
// call's parameters or result, and the build erases them.
const VALUE_EXPORT = /^export (?:async )?(?:const|let|function\*?|class|abstract class|enum) (\w+)/;
const TYPE_EXPORT = /^export (?:type|interface) \w+/;
// A default name, then names in braces, either one optional.
const IMPORTED = String.raw`(?:(\w+)(?:, )?)?(?:\{ ([^}]*) \})?`;
// Import attributes, as a JSON import has.
const ATTRIBUTES = String.raw`(?: with \{ [^}]* \})?`;
// A whole import on one line.
const IMPORT = new RegExp(String.raw`^import (?:type )?${IMPORTED} from "([^"]+)"${ATTRIBUTES};$`);
const SIDE_EFFECT_IMPORT = /^import "[^"]+";$/;
const DYNAMIC_IMPORT = /\bimport\(/;

const SEE = "See docs/rules/code/lint.md";

// The value exports of a file, by name, with their line numbers.
function findExports(file, lines, problems) {
	const exports = new Map();

	lines.forEach((line, index) => {
		if (!line.startsWith("export ")) return;

		const value = VALUE_EXPORT.exec(line);

		if (value) {
			exports.set(value[1], index + 1);
		} else if (!TYPE_EXPORT.test(line)) {
			problems.push(`${file}:${index + 1}: The test-only exports check can't read this export. Export a declaration, such as export const or export function. ${SEE}`);
		}
	});

	return exports;
}

// Adds each name the file imports from a checked file to used, as
// "file#name", and a problem for each import it can't read.
function findImports(file, lines, checked, used, problems) {
	lines.forEach((line, index) => {
		if (DYNAMIC_IMPORT.test(line)) {
			problems.push(`${file}:${index + 1}: The test-only exports check can't read a dynamic import. Use a static import on one line. ${SEE}`);

			return;
		}

		if (!line.startsWith("import ") || SIDE_EFFECT_IMPORT.test(line)) return;

		const found = IMPORT.exec(line);

		if (!found) {
			problems.push(`${file}:${index + 1}: The test-only exports check can't read this import. Write it on one line. ${SEE}`);

			return;
		}

		const [, , names = "", source] = found;

		if (!source.startsWith(".")) return;

		// The source imports .js, and the file is .ts.
		const target = path.posix.join(path.posix.dirname(file), source).replace(/\.js$/, ".ts");

		if (!checked.has(target)) return;

		for (const name of names.split(",")) {
			// "type X" and "X as Y" name the export X.
			const exported = name.trim().replace(/^type /, "").split(" as ")[0];

			if (exported !== "") used.add(`${target}#${exported}`);
		}
	});
}

// checked maps each source file's path to its text, and users maps the other
// files whose imports count. allowed lists, by file, the exported names that
// stay, or "*" for every name in a file. Returns one "file:line: message" per
// problem, and the exit code.
export function checkExports(checked, users, allowed) {
	const problems = [];
	const used = new Set();
	const known = new Set(Object.keys(checked));
	const exports = new Map(Object.entries(checked).map(([file, text]) => [file, findExports(file, text.split(/\r?\n/), problems)]));

	for (const [file, text] of [...Object.entries(checked), ...Object.entries(users)]) {
		findImports(file, text.split(/\r?\n/), known, used, problems);
	}

	for (const [file, names] of exports) {
		const allow = allowed[file] ?? [];

		for (const [name, line] of names) {
			if (!used.has(`${file}#${name}`) && !allow.includes("*") && !allow.includes(name)) {
				problems.push(`${file}:${line}: No other source file or script imports ${name}. Test it through a public call and drop the export. ${SEE}`);
			}
		}
	}

	return { lines: problems, exitCode: problems.length > 0 ? 1 : 0 };
}
