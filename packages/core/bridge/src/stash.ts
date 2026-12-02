// Reads JSON that the core mod builds in pieces. The tuner gives no reply to a
// command whose output passes about 2 MiB, so the bridge reads one piece per
// command and joins them. docs/design/core/mod/json.md describes the stash.

import type { z } from "zod";
import { CORE_STATE } from "./connect.js";
import { describeIssue, explainFailure } from "./errors.js";
import type { TunerClient } from "./tuner/client.js";

export type StashResult<T> =
	| { ok: true; value: T; bytes: number }
	| { ok: false; error: string };

// The end of each client's chain of reads. The core mod keeps one stash, which
// each build replaces, so a read runs from its build to its last piece before
// the next one starts.
const lastRead = new WeakMap<TunerClient, Promise<unknown>>();

// Runs the call, reads its JSON through the stash, and checks the schema. what
// names the JSON in errors. A failure comes back as an error, not an exception.
export async function readStash<T>(client: TunerClient, call: string, schema: z.ZodType<T>, what: string): Promise<StashResult<T>> {
	let json: string;

	try {
		json = await readInTurn(client, call);
	} catch (error) {
		return { ok: false, error: explainFailure(error, `${what} request`) };
	}

	let value: unknown;

	try {
		value = JSON.parse(json);
	} catch (error) {
		return { ok: false, error: `The core mod's ${what} JSON isn't valid: ${(error as Error).message}` };
	}

	const parsed = schema.safeParse(value);

	if (!parsed.success) {
		return { ok: false, error: `The core mod's ${what} JSON doesn't match the schema: ${parsed.error.issues.flatMap((issue) => describeIssue(issue, `the ${what}`)).join("; ")}` };
	}

	return { ok: true, value: parsed.data, bytes: Buffer.byteLength(json) };
}

function readInTurn(client: TunerClient, call: string): Promise<string> {
	const read = (lastRead.get(client) ?? Promise.resolve()).then(() => readPieces(client, call));

	// A failed read must not stop the ones after it.
	lastRead.set(client, read.catch(() => {}));

	return read;
}

// Asks the core mod to build and keep the JSON, then reads each piece with its
// own command and joins them. The core mod escapes each newline in the JSON, so
// the pieces join with nothing between.
async function readPieces(client: TunerClient, call: string): Promise<string> {
	const { lines } = await client.run(CORE_STATE, `SentientSystems_Stash(${call})`);
	const count = Number(lines.at(-1));

	if (lines.length !== 1 || !Number.isInteger(count) || count < 1) {
		throw new Error(`SentientSystems_Stash printed ${JSON.stringify(lines)}, not a piece count`);
	}

	const pieces: string[] = [];

	for (let piece = 1; piece <= count; piece++) {
		const result = await client.run(CORE_STATE, `SentientSystems_PrintPiece(${piece})`);

		pieces.push(result.lines.join(""));
	}

	return pieces.join("");
}
