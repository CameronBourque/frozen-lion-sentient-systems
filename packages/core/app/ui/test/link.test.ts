// Tests for link.ts.

import { describe, expect, test, vi } from "vitest";
import { keepLink } from "../src/link.js";

const STATUS = { type: "status", status: { phase: "idle" } };
const FEED = { type: "feed", actions: [], notes: [], logs: [] };

function stream(...events: unknown[]): Response {
	return new Response(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""));
}

// Each request takes the next step, and the last request never answers.
function startLink(steps: (Response | Error)[], findAgain = vi.fn(() => Promise.resolve())) {
	const log: string[] = [];
	const waits: number[] = [];
	const requests = steps.length + 1;
	const request = vi.fn((path: string) => {
		const step = steps.shift();

		log.push(`request ${path}`);

		if (step === undefined) {
			return new Promise<Response>(() => undefined);
		}

		return step instanceof Error ? Promise.reject(step) : Promise.resolve(step);
	});

	void keepLink({
		request,
		findAgain: () => {
			log.push("find");

			return findAgain();
		},
		onEvent: (event) => log.push(`event ${event.type}`),
		setLost: (lost) => log.push(lost === undefined ? "open" : `lost: ${lost.reason}, until ${lost.nextTry.getTime()}`),
		wait: (ms) => {
			waits.push(ms);

			return Promise.resolve();
		},
		now: () => 0,
	});

	return { log, waits, parked: () => vi.waitFor(() => expect(request).toHaveBeenCalledTimes(requests)) };
}

describe("keepLink", () => {
	test("passes each event on, once it marks the link open", async () => {
		const link = startLink([stream(STATUS, FEED)]);

		await link.parked();

		expect(link.log).toEqual([
			"request /events",
			"open",
			"event status",
			"event feed",
			"lost: The event stream ended, until 1000",
			"find",
			"request /events",
		]);
	});

	test("names the bridge's answer when it refuses the stream", async () => {
		const link = startLink([new Response("", { status: 500 })]);

		await link.parked();

		expect(link.log).toContain("lost: The bridge answered 500 to GET /events, until 1000");
	});

	test("doubles the wait up to 30 seconds while the bridge doesn't answer", async () => {
		const link = startLink(Array.from({ length: 7 }, () => new TypeError("Failed to fetch")));

		await link.parked();

		expect(link.waits).toEqual([1000, 2000, 4000, 8000, 16000, 30_000, 30_000]);
		expect(link.log).toContain("lost: Failed to fetch, until 1000");
	});

	test("waits a second again once a stream opens", async () => {
		const failed = (): Error => new TypeError("Failed to fetch");
		const link = startLink([failed(), failed(), stream(STATUS), failed()]);

		await link.parked();

		expect(link.waits).toEqual([1000, 2000, 1000, 2000]);
	});

	test("waits on the clock when no wait is given", async () => {
		vi.useFakeTimers({ now: 0 });

		const setLost = vi.fn();
		const request = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockReturnValue(new Promise(() => undefined));

		void keepLink({ request, findAgain: () => Promise.resolve(), onEvent: () => undefined, setLost });
		await vi.advanceTimersByTimeAsync(999);

		expect(setLost).toHaveBeenCalledWith({ reason: "Failed to fetch", nextTry: new Date(1000) });
		expect(request).toHaveBeenCalledOnce();

		await vi.advanceTimersByTimeAsync(1);

		expect(request).toHaveBeenCalledTimes(2);
		vi.useRealTimers();
	});

	test("asks for the address again before each new try, and names an ask that fails", async () => {
		const findAgain = vi.fn().mockRejectedValueOnce("The app didn't answer").mockResolvedValue(undefined);
		const link = startLink([stream(STATUS)], findAgain);

		await link.parked();

		expect(link.log.slice(4)).toEqual([
			"find",
			"lost: The app didn't answer, until 2000",
			"find",
			"request /events",
		]);
	});
});
