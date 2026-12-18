// Text for the errors the bridge reports, which several files share.

import type { z } from "zod";

export function describeIssues(error: z.ZodError, whole: string): string[] {
	return error.issues.flatMap((issue) => describeIssue(issue, whole));
}

// One issue lists every unknown field, so each gets its own line.
function describeIssue(issue: z.core.$ZodIssue, whole: string): string[] {
	const path = issue.path.join(".");

	if (issue.code === "unrecognized_keys") {
		return issue.keys.map((key) => `${path === "" ? key : `${path}.${key}`}: Unknown field`);
	}

	return [`${path === "" ? whole : path}: ${issue.message}`];
}
