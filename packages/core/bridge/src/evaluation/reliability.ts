// Reliability: docs/design/evaluation/reliability.md

import type { Limits } from "../config.js";
import type { GameRecord } from "./game-data.js";
import { gameSnapshotTurns, type Missing } from "./measures.js";
import type { GameData } from "./read-game.js";

type ModelCall = Extract<GameRecord, { event: "model_call" }>;

// costPerTurn is null when the model has no price.
export interface ModelUse {
	provider: string;
	id: string;
	calls: number;
	turns: number;
	inputTokensPerTurn: number;
	outputTokensPerTurn: number;
	costPerTurn: number | null;
}

export interface Reliability {
	turnsEnded: number;
	actions: number;
	failedActions: number;
	failedActionRate: number | null;
	forcedTurns: number;
	forcedByLimit: Partial<Record<keyof Limits, number>>;
	stoppedTurns: number;
	inputTokensPerTurn: number | null;
	outputTokensPerTurn: number | null;
	costPerTurn: number | null;
	models: ModelUse[];
	missing: Missing<ReliabilityName>[];
}

export type ReliabilityName = "failedActionRate" | "inputTokensPerTurn" | "outputTokensPerTurn" | "costPerTurn";

export interface GameReliability {
	game: Reliability;
	windows: Map<number, Reliability>;
}

// turn is undefined for records of a turn that never ended.
interface TurnRecords {
	turn?: number;
	records: GameRecord[];
}

const PER_TURN: ReliabilityName[] = ["inputTokensPerTurn", "outputTokensPerTurn", "costPerTurn"];

// A turn started again counts once; a load's records go to the next.
function groupTurns(records: GameRecord[], player: number): TurnRecords[] {
	const turns = new Map<number, GameRecord[]>();
	let pending: GameRecord[] = [];

	for (const record of records) {
		if (record.event === "turn_ended") {
			if (record.player === player) {
				turns.set(record.turn, [...(turns.get(record.turn) ?? []), ...pending]);
				pending = [];
			}
		} else if (record.event === "model_call" || ("player" in record && record.player === player)) {
			pending.push(record);
		}
	}

	return [...[...turns].map(([turn, turnRecords]) => ({ turn, records: turnRecords })), { records: pending }];
}

function sum(calls: ModelCall[], value: (call: ModelCall) => number): number {
	return calls.reduce((total, call) => total + value(call), 0);
}

// A partial sum never reads as the cost.
function cost(calls: ModelCall[]): number | undefined {
	let total = 0;

	for (const call of calls) {
		if (call.cost === undefined) {
			return undefined;
		}

		total += call.cost;
	}

	return total;
}

function modelUses(turns: TurnRecords[]): ModelUse[] {
	const uses = new Map<string, { provider: string; id: string; calls: ModelCall[]; turns: Set<number> }>();

	for (const { turn, records } of turns) {
		for (const record of records) {
			if (record.event !== "model_call" || turn === undefined) {
				continue;
			}

			const key = `${record.provider}/${record.id}`;
			const use = uses.get(key) ?? { provider: record.provider, id: record.id, calls: [], turns: new Set() };

			use.calls.push(record);
			use.turns.add(turn);
			uses.set(key, use);
		}
	}

	return [...uses.values()].map(({ provider, id, calls, turns: played }) => {
		const total = cost(calls);

		return {
			provider,
			id,
			calls: calls.length,
			turns: played.size,
			inputTokensPerTurn: sum(calls, (call) => call.inputTokens) / played.size,
			outputTokensPerTurn: sum(calls, (call) => call.outputTokens) / played.size,
			costPerTurn: total === undefined ? null : total / played.size,
		};
	});
}

// A quieter log has no actions or model calls to count.
function summarize(turns: TurnRecords[], decisions: boolean): Reliability {
	const records = turns.flatMap((turn) => turn.records);
	const ended = turns.filter((turn) => turn.turn !== undefined);
	// Only ended turns count for cost, as a stopped turn plays again.
	const calls = ended.flatMap((turn) => turn.records).filter((record): record is ModelCall => record.event === "model_call");
	const actions = records.filter((record) => record.event === "action");
	const failedActions = actions.filter((record) => !record.ok).length;
	const forced = records.filter((record) => record.event === "turn_forced");
	const forcedByLimit: Reliability["forcedByLimit"] = {};

	forced.forEach(({ limit }) => {
		forcedByLimit[limit] = (forcedByLimit[limit] ?? 0) + 1;
	});

	const reliability: Reliability = {
		turnsEnded: ended.length,
		actions: actions.length,
		failedActions,
		failedActionRate: null,
		forcedTurns: forced.length,
		forcedByLimit,
		stoppedTurns: records.filter((record) => record.event === "turn_stopped").length,
		inputTokensPerTurn: null,
		outputTokensPerTurn: null,
		costPerTurn: null,
		models: [],
		missing: [],
	};

	if (!decisions) {
		reliability.missing = ["failedActionRate" as const, ...PER_TURN].map((name) => ({ name, reason: "the log holds no decisions records" }));

		return reliability;
	}

	if (actions.length === 0) {
		reliability.missing.push({ name: "failedActionRate", reason: "no action records" });
	} else {
		reliability.failedActionRate = failedActions / actions.length;
	}

	if (ended.length === 0) {
		reliability.missing.push(...PER_TURN.map((name) => ({ name, reason: "no turn ended" })));

		return reliability;
	}

	const total = cost(calls);

	reliability.inputTokensPerTurn = sum(calls, (call) => call.inputTokens) / ended.length;
	reliability.outputTokensPerTurn = sum(calls, (call) => call.outputTokens) / ended.length;
	reliability.models = modelUses(ended);

	if (total === undefined) {
		reliability.missing.push({ name: "costPerTurn", reason: "a model call has no price" });
	} else {
		reliability.costPerTurn = total / ended.length;
	}

	return reliability;
}

// The records of a turn that never ended go to the last window.
export function measureReliability(game: GameData): GameReliability {
	const turns = groupTurns(game.records, game.player);
	const decisions = game.records.some((record) => record.event === "action" || record.event === "model_call");
	const snapshots = gameSnapshotTurns(game);
	const windows = new Map(snapshots.map((snapshot, index) => {
		const after = index === 0 ? -Infinity : snapshots[index - 1];
		const last = index === snapshots.length - 1;
		const inWindow = turns.filter(({ turn }) => turn === undefined ? last : turn > after && turn <= snapshot);

		return [snapshot, summarize(inWindow, decisions)];
	}));

	return { game: summarize(turns, decisions), windows };
}
