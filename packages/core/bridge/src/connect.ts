// Connect and resync: docs/design/core/bridge/connect-and-load.md

import { type CoreEvent, type LineHandlers, readLine } from "./events.js";
import { explainFailure, type GameClient, isCoreMissing } from "./game/client.js";
import type { LuaValue } from "./game/lua.js";
import type { Logger } from "./log.js";
import { readCheckpoints } from "./memory/checkpoints.js";
import type { Snapshots } from "./memory/snapshots.js";

// The seat claim: docs/design/architecture/agent-players.md#seat-claim
const SET_SEAT_CLAIM = "SentientSystems_SetSeatClaim";

export interface ConnectOptions {
	isRunOn: () => boolean;
	snapshots: Snapshots;
}

// Each printed event goes to the handlers, so a resync starts a turn.
export async function onConnect(client: GameClient, logger: Logger, { isRunOn, snapshots }: ConnectOptions, handlers: LineHandlers = {}): Promise<void> {
	try {
		await callCore(client, logger, "SentientSystems_GetVersion", [], handlers);
		// A failed version call skips these, which would fail the same way.
		await readCheckpoints(client, logger, snapshots);
		await claimAndResync(client, logger, isRunOn(), handlers);
	} catch (error) {
		logger.warn("core_check_failed", explainFailure(error, "core mod check", ". The bridge checks again when it reconnects"));
	}
}

// Warns and never throws, as onConnect does.
export async function resyncForRun(client: GameClient, logger: Logger, onEvent: (event: CoreEvent) => void): Promise<void> {
	try {
		await claimAndResync(client, logger, true, { onEvent });
	} catch (error) {
		logger.warn("resync_failed", explainFailure(error, "resync", ". The bridge resyncs again when it reconnects"));
	}
}

// Warns and never throws, so the action that claims the seat still runs.
export async function claimSeat(client: GameClient, logger: Logger): Promise<void> {
	try {
		await callCore(client, logger, SET_SEAT_CLAIM, [true], {});
	} catch (error) {
		logger.warn("seat_claim_failed", explainFailure(error, "seat claim", ". The next action claims the seat again"));
	}
}

// Warns and never throws, so a run always finishes its stop.
export async function clearSeatClaim(client: GameClient, logger: Logger): Promise<void> {
	// With no connection, the next connect clears it.
	if (!client.isConnected) {
		return;
	}

	try {
		await callCore(client, logger, SET_SEAT_CLAIM, [false], {});
	} catch (error) {
		// At the main menu the claim is already gone.
		if (!isCoreMissing(error)) {
			logger.warn("seat_claim_failed", explainFailure(error, "seat claim's end", ". The bridge clears the claim when it reconnects"));
		}
	}
}

// The resync names only agent players, so core learns of the seat first.
async function claimAndResync(client: GameClient, logger: Logger, isClaimed: boolean, handlers: LineHandlers): Promise<void> {
	await callCore(client, logger, SET_SEAT_CLAIM, [isClaimed], handlers);
	await callCore(client, logger, "SentientSystems_Resync", [], handlers);
}

async function callCore(client: GameClient, logger: Logger, name: string, args: LuaValue[], handlers: LineHandlers): Promise<void> {
	(await client.lines(name, args)).forEach((line) => readLine(line, logger, handlers));
}
