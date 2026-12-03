// Parses a YAML file's text with a schema, for the config file and the test
// presets.

import { parseDocument } from "yaml";
import type { z } from "zod";
import { describeIssue } from "../errors.js";

export type YamlResult<T> =
	| { ok: true; data: T }
	| { ok: false; errors: string[] };

// Each error names the field it is about.
export function parseYaml<T>(text: string, schema: z.ZodType<T>): YamlResult<T> {
	const document = parseDocument(text);

	if (document.errors.length > 0) {
		return { ok: false, errors: document.errors.map((error) => `The file isn't valid YAML: ${error.message}`) };
	}

	const parsed = schema.safeParse(document.toJS());

	return parsed.success
		? { ok: true, data: parsed.data }
		: { ok: false, errors: parsed.error.issues.flatMap((issue) => describeIssue(issue, "The file")) };
}
