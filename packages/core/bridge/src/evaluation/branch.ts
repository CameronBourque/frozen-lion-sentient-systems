// The finished branch: docs/design/evaluation/branch.md

import type { GameRecord, MetricsTurns, MetricsWritten } from "./game-data.js";

export interface Branch {
	// The checkpoint IDs from the finish back to the oldest one known.
	path: Set<string>;
	// The turns before it have no ID to tell the branches apart.
	firstTurn: number;
	// The turn of the win it ends at, when the game was played on after it.
	wonOn?: number;
}

function earlierIDs(records: GameRecord[]): Map<string, string> {
	const earlier = new Map<string, string>();

	for (const record of records) {
		if (record.event === "checkpoint") {
			[...record.before, record.id].reduce((before, id) => {
				earlier.set(id, before);

				return id;
			});
		}
	}

	return earlier;
}

// The last win, or the last write of a game that nobody has won.
function finish(writes: MetricsWritten[]): MetricsWritten | undefined {
	return writes.findLast(({ players }) => [...players.values()].some(({ ending }) => ending !== undefined)) ?? writes.at(-1);
}

// None when the finish has no ID, as in a game from before the IDs.
export function finishedBranch(records: GameRecord[], writes: MetricsWritten[]): Branch | undefined {
	const earlier = earlierIDs(records);
	const path = new Set<string>();
	const end = finish(writes);
	let id = end?.checkpoint;

	// An edited log could name an ID twice, so the path never loops.
	while (id !== undefined && !path.has(id)) {
		path.add(id);
		id = earlier.get(id);
	}

	if (path.size === 0) {
		return undefined;
	}

	const turns = writes.flatMap(({ turn, checkpoint }) => checkpoint !== undefined && path.has(checkpoint) ? [turn] : []);

	return { path, firstTurn: Math.min(...turns), wonOn: end === writes.at(-1) ? undefined : end?.turn };
}

function isOnBranch(branch: Branch | undefined, turn: number, id: string | undefined): boolean {
	return branch === undefined || turn < branch.firstTurn || (id !== undefined && branch.path.has(id));
}

// On the branch, a later start write comes from the middle of the turn.
export function branchMetrics(writes: MetricsWritten[], branch: Branch | undefined): MetricsTurns {
	const turns: MetricsTurns = new Map();

	for (const { turn, point, checkpoint, players } of writes) {
		const kept = turns.get(turn);
		const isLateStart = branch !== undefined && turn >= branch.firstTurn && point === "start" && kept?.start !== undefined;

		if (isOnBranch(branch, turn, checkpoint) && !isLateStart) {
			turns.set(turn, { ...kept, [point]: players });
		}
	}

	return turns;
}

// Only the records that name a turn. Each file's IDs start over.
export function branchRecords(files: GameRecord[][], branch: Branch | undefined): GameRecord[] {
	return files.flatMap((records) => {
		let id: string | undefined;

		return records.filter((record) => {
			if (record.event === "checkpoint") {
				({ id } = record);
			}

			return "turn" in record && record.turn !== undefined && isOnBranch(branch, record.turn, id);
		});
	});
}
