// Check 6, doc paths: docs/rules/docs.md#structure

import { checkDocPath, findDocPaths } from "../../doc-paths/src/doc-paths.mjs";
import { problem } from "./parse.mjs";

const codeSpan = /(`+)(.+?)\1/g;
const linkText = /\[([^\]]+)\]\(/g;

export function checkDocPaths(repo) {
	const context = {
		exists: (p) => repo.files.has(p),
		anchors: (p) => repo.docs.get(p)?.anchors,
	};
	const problems = [];

	for (const doc of repo.docs.values()) {
		doc.lines.forEach((line, i) => {
			// Lines in a code block are empty in doc.text, so they are skipped.
			if (doc.text[i] === "") return;

			// Code spans are blanked, so only link text is left, read once.
			const texts = [...line.matchAll(codeSpan)].map((match) => match[2]);

			texts.push(...[...doc.text[i].matchAll(linkText)].map((match) => match[1]));

			for (const text of texts) {
				for (const ref of findDocPaths(text)) {
					const message = checkDocPath(ref, context);

					if (message) problems.push(problem(doc.path, i + 1, "doc-path", message));
				}
			}
		});
	}

	return problems;
}
