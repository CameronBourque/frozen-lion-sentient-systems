// A fake terminal for the tests of code that reads keys.

import { PassThrough } from "node:stream";
import type { Key, Terminal } from "../../src/model/menu.js";

// A terminal whose input takes keypress events, and whose output and raw mode
// the test reads.
export function fakeTerminal(columns?: number): Terminal & { output: string; raw: boolean[]; press: (key: Key) => void } {
	const input = Object.assign(new PassThrough(), {
		setRawMode: (raw: boolean) => {
			terminal.raw.push(raw);
		},
	});
	const terminal = {
		input,
		output: "",
		raw: [] as boolean[],
		write: (text: string) => {
			terminal.output += text;
		},
		press: (key: Key) => input.emit("keypress", undefined, key),
		columns: () => columns,
	};

	return terminal;
}
