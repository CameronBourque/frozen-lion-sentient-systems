// Text for the errors the bridge reports, which several files share.

import type { z } from "zod";
import { CORE_STATE } from "./connect.js";
import { TunerLuaError, TunerMissingStateError, TunerTimeoutError } from "./tuner/client.js";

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

// retry follows only a missing state or a timeout, which may pass.
export function explainFailure(error: unknown, request: string, retry = ""): string {
	if (error instanceof TunerMissingStateError) {
		return `The core mod's state ${CORE_STATE} isn't loaded. Turn on Sentient Systems Core in Additional Content, then load a game${retry}`;
	}

	if (error instanceof TunerTimeoutError) {
		return `The game didn't answer the ${request} in time, maybe because a game is loading${retry}`;
	}

	if (error instanceof TunerLuaError) {
		return `The ${request} failed in the game: ${error.message.split("\n")[0]}`;
	}

	return `The ${request} failed: ${error instanceof Error ? error.message : String(error)}`;
}
