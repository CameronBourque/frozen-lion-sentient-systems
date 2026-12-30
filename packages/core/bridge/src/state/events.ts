// Schema: docs/design/core/mod/state.md

import { z } from "zod";

export const EVENTS = z.array(z.object({
	turn: z.number(),
	kind: z.enum(["unitLost", "unitCaptured", "concert", "village", "moveCancelled", "requestFailed"]).describe(
		[
			"unitLost: another player captured a unit of the player's. unitCaptured: the player captured one. concert: a rock band of the player's performed.",
			"village: a unit of the player's entered a tribal village or a meteor site. moveCancelled: no path reaches a unit's destination any more, so its move was cancelled.",
			"requestFailed: a request that an action result called held didn't go out, because the game no longer allowed it.",
		].join(" "),
	),
	text: z.string().describe(
		[
			"The popup's text, or the core mod's for a village reward, a cancelled move, or a failed request. A village's names the kind of reward, and the state shows the amounts.",
			"A concert's has its result, tourism, albums sold, and whether the band gained a promotion or a level, or broke up.",
		].join(" "),
	),
})).describe("From the previous turn and this one, oldest first. Lost when the game loads.");
