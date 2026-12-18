// The tools' player: docs/design/core/mcp-server/README.md

import type { GameClient } from "../game/client.js";
import { readGameNumber } from "./game-number.js";

export type PlayerResult =
	| { ok: true; playerID: number }
	| { ok: false; error: string };

export type PlayerSource = () => Promise<PlayerResult>;

// Asked on each call, so a load needs nothing more: docs/findings/game-api.md
export function localPlayer(client: GameClient): PlayerSource {
	return async () => {
		const read = await readGameNumber(client, "Game.GetLocalPlayer()", "player ID");

		return read.ok ? { ok: true, playerID: read.value } : read;
	};
}
