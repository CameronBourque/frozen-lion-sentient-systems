// Doc paths: docs/rules/docs.md#structure

// The lookbehind skips a path inside a longer one.
const DOC_PATH = /(?<![\w./~-])((?:docs|findings)\/[\w/.-]*\.md)(?:#([\w-]+))?(\*)?/g;

// A path without a docs/ prefix is also tried under docs/.
const ROOTS = ["", "docs/"];

export function findDocPaths(text) {
	return [...text.matchAll(DOC_PATH)].map((match) => ({
		raw: match[0],
		path: match[1],
		anchor: match[2],
		planned: match[3] === "*",
	}));
}

// `anchors(path)` is undefined when a file's anchors are unknown.
export function checkDocPath(ref, { exists, anchors = () => undefined }) {
	if (ref.planned) return checkPlanned(ref, exists);

	const found = ROOTS.map((root) => root + ref.path).find(exists);

	if (!found) return `${ref.raw} does not exist`;

	if (ref.anchor !== undefined && anchors(found) && !anchors(found).has(ref.anchor.toLowerCase())) {
		return `#${ref.anchor} is not a heading in ${found}`;
	}
}

function checkPlanned(ref, exists) {
	if (!ref.path.startsWith("docs/")) return `${ref.raw} is planned, so write its path from docs/`;

	if (exists(ref.path)) return `${ref.raw} exists, so remove the *`;
}
