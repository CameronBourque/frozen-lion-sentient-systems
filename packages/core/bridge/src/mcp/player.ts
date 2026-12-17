// The tools' player: docs/design/core/mcp-server/README.md

import type { TunerClient } from "../tuner/client.js";
import { readGameNumber } from "./game-number.js";

export type PlayerResult =
	| { ok: true; playerID: number }
	| { ok: false; error: string };

export type PlayerSource = () => Promise<PlayerResult>;

// Asked on each call, so a load needs nothing more: docs/findings/game-api.md
export function localPlayer(client: TunerClient): PlayerSource {
	return async () => {
		const read = await readGameNumber(client, "Game.GetLocalPlayer()", "player ID");

		return read.ok ? { ok: true, playerID: read.value } : read;
	};
}
