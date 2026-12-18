// The tools' player: docs/design/core/mcp-server/README.md

import type { GameClient } from "../game/client.js";
import { readGame } from "../game/game.js";

export type PlayerResult =
	| { ok: true; playerID: number }
	| { ok: false; error: string };

export type PlayerSource = () => Promise<PlayerResult>;

// Asked on each call, so a load needs nothing more: docs/findings/game-api.md
export function localPlayer(client: GameClient): PlayerSource {
	return async () => {
		const read = await readGame(client);

		if (!read.ok) {
			return read;
		}

		const { localPlayer } = read.value;

		return localPlayer >= 0 ? { ok: true, playerID: localPlayer } : { ok: false, error: `The game's local player is ${localPlayer}, not a player ID` };
	};
}
