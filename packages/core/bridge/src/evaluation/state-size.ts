// Fits each model's input tokens against its turn messages' bytes, and gives
// the state's size at each snapshot turn, in bytes and in tokens.
// docs/design/evaluation/state-size.md has the design.

import type { RunMode } from "../model/providers/provider.js";
import type { GameRecord } from "./game-data.js";
import { gameSnapshotTurns, type Missing } from "./measures.js";
import type { GameData } from "./read-game.js";

type StateSizeRecord = Extract<GameRecord, { event: "state_size" }>;

type ModelCall = Extract<GameRecord, { event: "model_call" }>;

export type FitName = "fixedTokens" | "tokensPerByte";

// A model's input tokens on the first call after a turn message, as a fixed
// part plus tokens per byte of the message. points is the messages it fits.
// mode is left out when the log doesn't name it. The Agent SDK logs a round
// of calls as one call, so its fit doesn't compare with the other modes.
export interface TokenFit {
	mode?: RunMode;
	provider: string;
	id: string;
	points: number;
	fixedTokens: number | null;
	tokensPerByte: number | null;
	missing: Missing<FitName>[];
}

export type StateName = "bytes" | "tokens";

export interface SectionTokens {
	name: string;
	bytes: number;
	tokens: number | null;
}

// The state as the snapshot turn began, with its sections largest first.
export interface StateSnapshot {
	bytes: number | null;
	tokens: number | null;
	sections: SectionTokens[];
	missing: Missing<StateName>[];
}

export interface GameStateSize {
	fits: TokenFit[];
	// By snapshot turn.
	snapshots: Map<number, StateSnapshot>;
}

// A turn message, and the first model call after it, which read it.
interface Pair {
	state: StateSizeRecord;
	call: ModelCall;
}

function modelKey({ mode, provider, id }: { mode?: RunMode; provider: string; id: string }): string {
	return `${mode ?? ""}/${provider}/${id}`;
}

// A state_size with no model call before the next one is a turn that stopped
// before it called the model, so it pairs with nothing.
function pairCalls(records: GameRecord[], player: number): Pair[] {
	const pairs: Pair[] = [];
	let waiting: StateSizeRecord | undefined;

	for (const record of records) {
		if (record.event === "state_size" && record.player === player) {
			waiting = record;
		} else if (record.event === "model_call" && waiting !== undefined) {
			pairs.push({ state: waiting, call: record });
			waiting = undefined;
		}
	}

	return pairs;
}

// Least squares through each message's bytes and its call's input tokens.
function fitModel(pairs: Pair[]): TokenFit {
	const { mode, provider, id } = pairs[0].call;
	const fit: TokenFit = { ...(mode === undefined ? {} : { mode }), provider, id, points: pairs.length, fixedTokens: null, tokensPerByte: null, missing: [] };
	const bytes = pairs.map(({ state }) => state.messageBytes);
	const tokens = pairs.map(({ call }) => call.inputTokens);
	const meanBytes = bytes.reduce((total, value) => total + value, 0) / bytes.length;
	const meanTokens = tokens.reduce((total, value) => total + value, 0) / tokens.length;
	const spread = bytes.reduce((total, value) => total + (value - meanBytes) ** 2, 0);

	if (pairs.length < 2 || spread === 0) {
		const reason = pairs.length < 2 ? "fewer than 2 turn messages" : "every turn message has the same bytes";

		fit.missing = (["fixedTokens", "tokensPerByte"] as const).map((name) => ({ name, reason }));

		return fit;
	}

	const together = bytes.reduce((total, value, index) => total + (value - meanBytes) * (tokens[index] - meanTokens), 0);

	fit.tokensPerByte = together / spread;
	fit.fixedTokens = meanTokens - fit.tokensPerByte * meanBytes;

	return fit;
}

function fitModels(pairs: Pair[]): TokenFit[] {
	const byModel = Map.groupBy(pairs, ({ call }) => modelKey(call));

	return [...byModel.values()].map(fitModel);
}

// The tokens per byte of the model that read the record's message, or why
// there are none.
function recordRate(record: StateSizeRecord, pairs: Pair[], fits: Map<string, TokenFit>): number | string {
	const pair = pairs.find(({ state }) => state === record);

	if (pair === undefined) {
		return "no model call read its turn message";
	}

	return fits.get(modelKey(pair.call))?.tokensPerByte ?? `${pair.call.id} has no tokens per byte`;
}

function stateSnapshot(record: StateSizeRecord | undefined, pairs: Pair[], fits: Map<string, TokenFit>): StateSnapshot {
	if (record === undefined) {
		const reason = "no state_size record";

		return { bytes: null, tokens: null, sections: [], missing: [{ name: "bytes", reason }, { name: "tokens", reason }] };
	}

	const rate = recordRate(record, pairs, fits);
	const tokens = (bytes: number): number | null => typeof rate === "number" ? bytes * rate : null;

	return {
		bytes: record.stateBytes,
		tokens: tokens(record.stateBytes),
		sections: record.sections.map(({ name, bytes }) => ({ name, bytes, tokens: tokens(bytes) })),
		missing: typeof rate === "number" ? [] : [{ name: "tokens", reason: rate }],
	};
}

// Every turn message counts in the fits. A snapshot reads its turn's first
// record outside an answer turn, the state as the turn began.
export function measureStateSize(game: GameData): GameStateSize {
	const pairs = pairCalls(game.records, game.player);
	const fits = fitModels(pairs);
	const fitsByModel = new Map(fits.map((fit) => [modelKey(fit), fit]));
	const records = game.records.filter((record): record is StateSizeRecord => record.event === "state_size" && record.player === game.player && record.answer !== true);
	const snapshots = new Map(gameSnapshotTurns(game).map((turn) => [turn, stateSnapshot(records.find((record) => record.turn === turn), pairs, fitsByModel)]));

	return { fits, snapshots };
}
