// Bridge link: docs/design/core/bridge-window/control/control-api/events.md

import type { ControlEvent } from "../../../bridge/src/control/window/http.js";
import type { BridgeRequest } from "./bridge.js";
import { readEvents } from "./events.js";

const FIRST_WAIT_MS = 1000;
const LONGEST_WAIT_MS = 30_000;

export interface BridgeLost {
	reason: string;
	nextTry: Date;
}

interface LinkCalls {
	request: BridgeRequest;
	findAgain: () => Promise<void>;
	onEvent: (event: ControlEvent) => void;
	setLost: (lost: BridgeLost | undefined) => void;
	wait?: (ms: number) => Promise<void>;
	now?: () => number;
}

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

async function readStream({ request, onEvent, setLost }: LinkCalls, opened: () => void): Promise<string> {
	let first = true;

	for await (const event of readEvents(await request("/events"))) {
		if (first) {
			first = false;
			setLost(undefined);
			opened();
		}

		onEvent(event);
	}

	return "The event stream ended";
}

export async function keepLink(calls: LinkCalls): Promise<never> {
	const { findAgain, setLost, wait = sleep, now = Date.now } = calls;
	let waitMs = FIRST_WAIT_MS;
	let found = true;

	for (;;) {
		let reason: string;

		try {
			if (!found) {
				await findAgain();
			}

			reason = await readStream(calls, () => {
				waitMs = FIRST_WAIT_MS;
			});
		} catch (error) {
			reason = error instanceof Error ? error.message : String(error);
		}

		setLost({ reason, nextTry: new Date(now() + waitMs) });
		await wait(waitMs);
		waitMs = Math.min(waitMs * 2, LONGEST_WAIT_MS);
		found = false;
	}
}
