// Terms screens: docs/findings/lua/front-end.md#terms-screens

import { explainFailure, type GameClient } from "../game/client.js";
import type { Logger } from "../log.js";

// A reply that needs no line, such as a hidden panel, isn't listed.
const REPLIES: Record<string, { level: "info" | "warn"; event: string; msg: string }> = {
	"copyright:accepted": { level: "info", event: "terms_accepted", msg: "Accepted the copyright screen" },
	"legal:accepted": { level: "info", event: "terms_accepted", msg: "Accepted the 2K legal screen" },
	"legal:other": { level: "info", event: "my2k_closed", msg: "Closed a 2K dialog that wasn't the legal screen" },
	"legal:refused": { level: "warn", event: "terms_failed", msg: "The game refused the accept on the 2K legal screen, so it waits for a click" },
};

async function acceptScreen(logger: Logger, screen: "copyright" | "legal", accept: () => Promise<string>): Promise<void> {
	let reply: string;

	try {
		reply = await accept();
	} catch (error) {
		logger.warn("terms_failed", explainFailure(error, `accept on the ${screen} screen`), { screen });

		return;
	}

	const line = REPLIES[`${screen}:${reply}`];

	if (line) {
		logger[line.level](line.event, line.msg, { screen });
	}
}

// The copyright screen comes first, since the main menu loads after it.
export async function acceptTermsScreens(client: GameClient, logger: Logger): Promise<void> {
	await acceptScreen(logger, "copyright", () => client.menu.acceptCopyright());
	await acceptScreen(logger, "legal", () => client.menu.acceptLegal());
}
