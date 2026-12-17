// Game load: docs/design/core/bridge/connect-and-load.md

import type { Feed } from "./control/feed.js";
import type { CoreEvent } from "./events.js";
import type { Logger } from "./log.js";
import type { TunerClient } from "./tuner/client.js";

interface LoadTargets {
	client: Pick<TunerClient, "forgetStates">;
	logger: Pick<Logger, "openFile">;
	feed: Pick<Feed, "startGame">;
	newLogFile: () => string;
}

export function onLoadEvent(event: CoreEvent, { client, logger, feed, newLogFile }: LoadTargets): void {
	if (event.type === "load_ready") {
		// A quit doesn't disconnect, so a reconnect can't mark a new game.
		logger.openFile(newLogFile());
		feed.startGame();
	} else if (event.type === "game_ready") {
		// A load that keeps the socket leaves the old state list.
		client.forgetStates();
	} else if (event.type === "game_exit") {
		// The main menu's lines go to a file of their own.
		logger.openFile(newLogFile());
		client.forgetStates();
	}
}
