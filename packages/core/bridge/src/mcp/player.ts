// The tools' player: docs/design/core/mcp-server/README.md

import type { GameClient } from "../game/client.js";
import { readGame } from "../game/game.js";

// No name when the game couldn't be asked for it.
export interface ActingPlayer {
	playerID: number;
	name?: string;
}

export type PlayerResult =
	| ({ ok: true } & ActingPlayer)
	| { ok: false; error: string };

export type PlayerSource = () => Promise<PlayerResult>;

const NO_PLAYER = "No agent has a turn to play now. Each one has ended its turn, or its next turn hasn't started. Try again later";

// Asked on each call, since an end turn moves on to the next agent.
export function currentPlayer(client: GameClient): PlayerSource {
	return async () => {
		const read = await readGame(client);

		if (!read.ok) {
			return read;
		}

		const { player, name } = read.value;

		return player === undefined ? { ok: false, error: NO_PLAYER } : { ok: true, playerID: player, name };
	};
}
