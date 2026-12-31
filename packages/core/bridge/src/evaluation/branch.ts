// The branch that a report covers: docs/design/evaluation/branch.md

import type { GameRecord, MetricsTurns, MetricsWritten } from "./game-data.js";

export interface Branch {
	// The checkpoint IDs from the report's end back to the oldest one known.
	path: Set<string>;
	// The turns before it have no ID to tell the branches apart.
	firstTurn: number;
}

// One that a report can end at, with the last turn and time it covers.
export interface Checkpoint {
	id: string;
	kind: "save" | "win" | "unsaved";
	turn: number;
	time: string;
}

function checkpointChains(records: GameRecord[]): string[][] {
	return records.flatMap((record) => record.event === "checkpoint" ? [[...record.before, record.id]] : []);
}

// The IDs that a save or a win took.
export function usedCheckpoints(records: GameRecord[]): Set<string> {
	return new Set(checkpointChains(records).flatMap((chain) => chain.slice(0, -1)));
}

function earlierIDs(records: GameRecord[]): Map<string, string> {
	return new Map(checkpointChains(records).flatMap((chain) => chain.slice(1).map((id, index) => [id, chain[index]] as const)));
}

function pathTo(end: string, earlier: Map<string, string>): Set<string> {
	const path = new Set<string>();
	let id: string | undefined = end;

	// An edited log could name an ID twice, so the path never loops.
	while (id !== undefined && !path.has(id)) {
		path.add(id);
		id = earlier.get(id);
	}

	return path;
}

function writesOn(path: Set<string>, writes: MetricsWritten[]): MetricsWritten[] {
	return writes.filter(({ checkpoint }) => checkpoint !== undefined && path.has(checkpoint));
}

function isWin({ players }: MetricsWritten): boolean {
	return [...players.values()].some(({ ending }) => ending !== undefined);
}

export function lastWin(writes: MetricsWritten[]): MetricsWritten | undefined {
	return writes.findLast(isWin);
}

// In the order that the game used them.
export function gameCheckpoints(records: GameRecord[], writes: MetricsWritten[]): Checkpoint[] {
	const chains = checkpointChains(records);
	const earlier = earlierIDs(records);
	const used = usedCheckpoints(records);
	const played = new Set(writes.flatMap(({ checkpoint }) => checkpoint ?? []));
	const won = new Set(writes.filter(isWin).map(({ checkpoint }) => checkpoint));

	return [...new Set([...chains.flat(), ...played])].flatMap((id) => {
		const last = writesOn(pathTo(id, earlier), writes).at(-1);

		// No turn leads to it, or the game was left before it played one.
		if (last === undefined || (!used.has(id) && !played.has(id))) {
			return [];
		}

		const kind = won.has(id) ? "win" : used.has(id) ? "save" : "unsaved";

		return [{ id, kind, turn: last.turn, time: last.time }];
	});
}

export function branchTo(end: string, records: GameRecord[], writes: MetricsWritten[]): Branch {
	const path = pathTo(end, earlierIDs(records));

	return { path, firstTurn: Math.min(...writesOn(path, writes).map(({ turn }) => turn)) };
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
