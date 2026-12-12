// What the bridge does when a game loads or the player exits it: a new log
// file, a fresh state list, and an empty feed.
// docs/design/core/bridge/connect-and-load.md has the design.

import type { Feed } from "./control/feed.js";
import type { CoreEvent } from "./events.js";
import type { Logger } from "./log.js";
import type { TunerClient } from "./tuner/client.js";

// What a load or an exit changes. newLogFile gives the path for the next log
// file.
interface LoadTargets {
	client: Pick<TunerClient, "forgetStates">;
	logger: Pick<Logger, "openFile">;
	feed: Pick<Feed, "startGame">;
	newLogFile: () => string;
}

export function onLoadEvent(event: CoreEvent, { client, logger, feed, newLogFile }: LoadTargets): void {
	if (event.type === "load_ready") {
		// A quit to the main menu doesn't disconnect, so a reconnect can't
		// mark a new game. The feed starts over where the game's file does.
		logger.openFile(newLogFile());
		feed.startGame();
	} else if (event.type === "game_ready") {
		// A load that keeps the socket leaves the old state list.
		client.forgetStates();
	} else if (event.type === "game_exit") {
		// The game's file ends here, so the main menu's lines go to a file of
		// their own. InGame is gone, so the old state list is stale too. The
		// feed keeps the game's records until the next load.
		logger.openFile(newLogFile());
		client.forgetStates();
	}
}
