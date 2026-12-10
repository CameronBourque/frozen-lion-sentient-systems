// On each connect to the tuner, logs the core mod's version and asks whose turn
// is active. A failure warns and never throws: a game load resets the socket,
// and the next connect tries again. docs/design/core/bridge.md has the design.

import { explainFailure } from "./errors.js";
import { type CoreEvent, type LineHandlers, readLine } from "./events.js";
import type { Logger } from "./log.js";
import type { TunerClient } from "./tuner/client.js";

// The core mod's UI state, where its functions for the bridge live.
export const CORE_STATE = "SentientSystemsCore_UI";

// Each event the calls print goes to the handlers, so a resync starts a turn.
export async function onConnect(client: TunerClient, logger: Logger, handlers: LineHandlers = {}): Promise<void> {
	try {
		await callCore(client, logger, "SentientSystems_GetVersion()", handlers);
		// A failed version call skips this one, which would fail the same way.
		await callCore(client, logger, "SentientSystems_Resync()", handlers);
	} catch (error) {
		logger.warn("core_check_failed", explainFailure(error, "core mod check", ". The bridge checks again when it reconnects"));
	}
}

// Asks the core mod again whose turn is active, so a new run starts from the
// turn in progress. Warns and never throws, as onConnect does.
export async function resync(client: TunerClient, logger: Logger, onEvent: (event: CoreEvent) => void): Promise<void> {
	try {
		await callCore(client, logger, "SentientSystems_Resync()", { onEvent });
	} catch (error) {
		logger.warn("resync_failed", explainFailure(error, "resync", ". The bridge resyncs again when it reconnects"));
	}
}

// Runs Lua in the core mod's state and reads each line it prints.
async function callCore(client: TunerClient, logger: Logger, lua: string, handlers: LineHandlers): Promise<void> {
	const { lines } = await client.run(CORE_STATE, lua);

	lines.forEach((line) => readLine(line, logger, handlers));
}
