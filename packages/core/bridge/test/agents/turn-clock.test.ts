// Tests for agents/turn-clock.ts: the time left in a turn, and the abort once
// it is up.

import { afterEach, expect, test, vi } from "vitest";
import { TIME_LIMIT, startTurnClock } from "../../src/agents/turn-clock.js";

afterEach(() => {
	vi.useRealTimers();
});

test("counts down the time left, and aborts with the time limit once it is up", () => {
	vi.useFakeTimers({ now: new Date("2026-12-07T12:00:00Z") });

	const clock = startTurnClock(60_000, () => new Date());

	vi.advanceTimersByTime(20_000);
	expect(clock.remainingMs()).toBe(40_000);
	expect(clock.signal.aborted).toBe(false);

	vi.advanceTimersByTime(40_000);
	expect(clock.signal.reason).toBe(TIME_LIMIT);
});

test("never aborts once stopped", () => {
	vi.useFakeTimers();

	const clock = startTurnClock(1_000, () => new Date());

	clock.stop();
	vi.advanceTimersByTime(2_000);

	expect(clock.signal.aborted).toBe(false);
});
