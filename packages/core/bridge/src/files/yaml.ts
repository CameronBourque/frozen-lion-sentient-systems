// Parses YAML with a schema, for the config file and the test presets.

import { parseDocument } from "yaml";
import type { z } from "zod";
import { describeIssues } from "../errors.js";

export type YamlResult<T> =
	| { ok: true; data: T }
	| { ok: false; errors: string[] };

export function parseYaml<T>(text: string, schema: z.ZodType<T>): YamlResult<T> {
	const document = parseDocument(text);

	if (document.errors.length > 0) {
		return { ok: false, errors: document.errors.map((error) => `The file isn't valid YAML: ${error.message}`) };
	}

	const parsed = schema.safeParse(document.toJS());

	return parsed.success
		? { ok: true, data: parsed.data }
		: { ok: false, errors: describeIssues(parsed.error, "The file") };
}
