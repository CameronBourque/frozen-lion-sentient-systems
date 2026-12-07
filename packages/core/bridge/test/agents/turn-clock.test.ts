// Tests for agents/turn-clock.ts: the time left in a turn, the abort once it is
// up, and a clock that stands still while the run is paused.

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { runPause } from "../../src/agents/pause.js";
import { TIME_LIMIT, startTurnClock } from "../../src/agents/turn-clock.js";

beforeEach(() => {
	vi.useFakeTimers({ now: new Date("2026-12-07T12:00:00Z") });
});

afterEach(() => {
	vi.useRealTimers();
});

const now = (): Date => new Date();

test("counts down the time left, and aborts with the time limit once it is up", () => {
	const clock = startTurnClock(60_000, now, runPause());

	vi.advanceTimersByTime(20_000);
	expect(clock.remainingMs()).toBe(40_000);
	expect(clock.signal.aborted).toBe(false);

	vi.advanceTimersByTime(40_000);
	expect(clock.signal.reason).toBe(TIME_LIMIT);
});

test("never aborts once stopped, and stops listening for a pause", () => {
	const pause = runPause();
	const clock = startTurnClock(1_000, now, pause);

	clock.stop();
	pause.pause();
	pause.resume();
	vi.advanceTimersByTime(2_000);

	expect(clock.signal.aborted).toBe(false);
});

test("stands still while the run is paused, then counts the time that was left", () => {
	const pause = runPause();
	const clock = startTurnClock(60_000, now, pause);

	vi.advanceTimersByTime(20_000);
	pause.pause();
	vi.advanceTimersByTime(10 * 60_000);

	expect(clock.remainingMs()).toBe(40_000);
	expect(clock.signal.aborted).toBe(false);

	pause.resume();
	vi.advanceTimersByTime(39_999);
	expect(clock.signal.aborted).toBe(false);

	vi.advanceTimersByTime(1);
	expect(clock.signal.reason).toBe(TIME_LIMIT);
});

test("starts still in a paused run, and counts from the resume", () => {
	const pause = runPause();

	pause.pause();

	const clock = startTurnClock(60_000, now, pause);

	vi.advanceTimersByTime(5 * 60_000);
	pause.resume();
	vi.advanceTimersByTime(30_000);

	expect(clock.remainingMs()).toBe(30_000);
	clock.stop();
});
