// Doc path rule: docs/rules/code/lint.md

import fs from "node:fs";
import path from "node:path";
import { parse } from "../../check-docs/src/parse.mjs";
import { checkDocPath, findDocPaths } from "../../doc-paths/src/doc-paths.mjs";

export function findDocPathProblems(text, docs) {
	return findDocPaths(text).map((ref) => checkDocPath(ref, docs)).filter(Boolean);
}

// Reads the docs from the files under the repo root.
export function repoDocs(root) {
	const anchors = new Map();

	return {
		exists: (file) => fs.existsSync(path.join(root, file)),
		anchors(file) {
			if (!anchors.has(file)) anchors.set(file, parse(file, fs.readFileSync(path.join(root, file), "utf8")).anchors);

			return anchors.get(file);
		},
	};
}
