// Reads one whole number from the game, such as the turn.

import { explainFailure, type GameClient } from "../game/client.js";

export type NumberResult =
	| { ok: true; value: number }
	| { ok: false; error: string };

export async function readGameNumber(client: GameClient, call: string, what: string): Promise<NumberResult> {
	let lines: string[];

	try {
		lines = await client.lines(`print(${call})`);
	} catch (error) {
		return { ok: false, error: explainFailure(error, `${what} request`) };
	}

	const value = Number(lines[0]);

	return lines.length === 1 && Number.isInteger(value) && value >= 0
		? { ok: true, value }
		: { ok: false, error: `${call} printed ${JSON.stringify(lines)}, not a ${what}` };
}
