// Connect and resync: docs/design/core/bridge/connect-and-load.md

import { type CoreEvent, type LineHandlers, readLine } from "./events.js";
import { explainFailure, type GameClient } from "./game/client.js";
import type { Logger } from "./log.js";

// Each printed event goes to the handlers, so a resync starts a turn.
export async function onConnect(client: GameClient, logger: Logger, handlers: LineHandlers = {}): Promise<void> {
	try {
		await callCore(client, logger, "SentientSystems_GetVersion()", handlers);
		// A failed version call skips this one, which would fail the same way.
		await callCore(client, logger, "SentientSystems_Resync()", handlers);
	} catch (error) {
		logger.warn("core_check_failed", explainFailure(error, "core mod check", ". The bridge checks again when it reconnects"));
	}
}

// Warns and never throws, as onConnect does.
export async function resync(client: GameClient, logger: Logger, onEvent: (event: CoreEvent) => void): Promise<void> {
	try {
		await callCore(client, logger, "SentientSystems_Resync()", { onEvent });
	} catch (error) {
		logger.warn("resync_failed", explainFailure(error, "resync", ". The bridge resyncs again when it reconnects"));
	}
}

async function callCore(client: GameClient, logger: Logger, lua: string, handlers: LineHandlers): Promise<void> {
	(await client.lines(lua)).forEach((line) => readLine(line, logger, handlers));
}
