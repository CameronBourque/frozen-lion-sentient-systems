// Tests for agents/pause.ts: the switch, its listeners, and the wait that
// ends on a resume or an abort.

import { expect, test, vi } from "vitest";
import { runPause } from "../../src/agents/pause.js";

test("tells each listener of each change, and nothing of a repeat", () => {
	const pause = runPause();
	const listener = vi.fn();
	const stop = pause.onChange(listener);

	pause.pause();
	pause.pause();
	expect(pause.paused()).toBe(true);
	pause.resume();
	pause.resume();
	stop();
	pause.pause();

	expect(listener.mock.calls).toEqual([[true], [false]]);
});

test("a wait ends at once while the run plays, or once its signal has aborted", async () => {
	const pause = runPause();

	await pause.wait(new AbortController().signal);
	pause.pause();
	await pause.wait(AbortSignal.abort());
});

test("a wait ends on the resume, and stops listening", async () => {
	const pause = runPause();
	const listener = vi.fn();

	pause.pause();

	const waiting = pause.wait(new AbortController().signal);

	pause.onChange(listener);
	pause.resume();
	await waiting;
	pause.pause();
	pause.resume();

	expect(listener).toHaveBeenCalledTimes(3);
});

test("a wait ends when its signal aborts during the pause", async () => {
	const pause = runPause();
	const controller = new AbortController();

	pause.pause();

	const waiting = pause.wait(controller.signal);

	controller.abort();
	await waiting;

	expect(pause.paused()).toBe(true);
});
