// Unsaved play: docs/design/core/bridge/log-cleanup.md

import fs from "node:fs";
import path from "node:path";
import { usedCheckpoints } from "./evaluation/branch.js";
import { type GameRecord, parseLog } from "./evaluation/game-data.js";
import { LOG_EVENTS } from "./log-events.js";
import { metricsFilePath } from "./metrics/metrics-file.js";

export type UnsavedLogs = { ok: true; files: string[] } | { ok: false; error: string };

interface Log {
	file: string;
	records: GameRecord[];
	// The checkpoint IDs of its own play, without the ones before them.
	ids: string[];
	// Whether a save would show in it.
	showsSaves: boolean;
	hasPlay: boolean;
}

// Quotes inside a JSON string are escaped, so only a real field matches.
const CHECKPOINT_LEVEL = `"level":"${LOG_EVENTS.checkpoint.level}"`;

function readLog(file: string): Log {
	const text = fs.readFileSync(file, "utf8");
	const { value: records, warnings } = parseLog(text, file);

	return {
		file,
		records,
		ids: records.flatMap((record) => record.event === "checkpoint" ? [record.id] : []),
		showsSaves: warnings.length === 0 && text.includes(CHECKPOINT_LEVEL),
		hasPlay: fs.existsSync(metricsFilePath(file)) || records.some(({ event }) => event !== "metrics_failed"),
	};
}

function isUnsaved({ ids, showsSaves, hasPlay }: Log, used: Set<string>): boolean {
	return showsSaves && (ids.length > 0 ? !ids.some((id) => used.has(id)) : !hasPlay);
}

// Without its last proof, saved play would look unsaved the next time.
function withoutProofs(unsaved: Log[], kept: Log[]): Log[] {
	const proven = usedCheckpoints(kept.flatMap(({ records }) => records));
	const unproven = new Set(kept.flatMap(({ ids }) => ids).filter((id) => !proven.has(id)));

	return unsaved.filter(({ records }) => {
		const proofs = [...usedCheckpoints(records)].filter((id) => unproven.has(id));

		proofs.forEach((id) => unproven.delete(id));

		return proofs.length === 0;
	});
}

export function findUnsavedLogs(folder: string): UnsavedLogs {
	let logs: Log[];

	try {
		logs = fs.readdirSync(folder).filter((name) => name.endsWith(".log")).sort().map((name) => readLog(path.join(folder, name)));
	} catch (error) {
		// fs only throws Errors.
		return { ok: false, error: `Can't tell which logs in ${folder} hold unsaved play: ${(error as Error).message}` };
	}

	const used = usedCheckpoints(logs.flatMap(({ records }) => records));
	const unsaved = logs.filter((log) => isUnsaved(log, used));
	const kept = logs.filter((log) => !unsaved.includes(log));

	return { ok: true, files: withoutProofs(unsaved, kept).map(({ file }) => file) };
}
