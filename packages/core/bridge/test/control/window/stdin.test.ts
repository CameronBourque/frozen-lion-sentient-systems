// Tests for control/window/stdin.ts: the lines and the end of a fake input.

import { PassThrough } from "node:stream";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readAppInput } from "../../../src/control/window/stdin.js";
import { Logger } from "../../../src/log.js";

let input: PassThrough;
const quit = vi.fn(() => Promise.resolve());

beforeEach(() => {
	vi.spyOn(console, "warn").mockImplementation(() => {});
	input = new PassThrough();
	quit.mockClear();
	readAppInput(input, { quit }, new Logger("debug"));
});

afterEach(() => {
	vi.restoreAllMocks();
});

test("quits on a quit line", async () => {
	input.write("quit\n");

	await vi.waitFor(() => expect(quit).toHaveBeenCalledWith("The app asked the bridge to quit"));
});

test("reads a quit line with spaces or a Windows line end", async () => {
	input.write("  quit \r\n");

	await vi.waitFor(() => expect(quit).toHaveBeenCalledWith("The app asked the bridge to quit"));
});

test("quits when the input ends", async () => {
	input.end();

	await vi.waitFor(() => expect(quit).toHaveBeenCalledWith("The app closed the bridge's input"));
});

test("warns about any other line and keeps running", async () => {
	input.write("stop\n");

	await vi.waitFor(() => expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("Ignored a line from the app that the bridge doesn't know: stop")));
	expect(quit).not.toHaveBeenCalled();
});
