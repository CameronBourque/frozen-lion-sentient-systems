// A fake terminal for the tests of code that reads keys.

import { PassThrough } from "node:stream";
import type { Key, Terminal } from "../../src/model/menu.js";

// A terminal whose input takes keypress events, and whose output, raw mode,
// and holds on the console's other lines the test reads.
export function fakeTerminal(columns?: number): Terminal & { output: string; raw: boolean[]; holds: number; press: (key: Key) => void } {
	const input = Object.assign(new PassThrough(), {
		setRawMode: (raw: boolean) => {
			terminal.raw.push(raw);
		},
	});
	const terminal = {
		input,
		output: "",
		raw: [] as boolean[],
		holds: 0,
		write: (text: string) => {
			terminal.output += text;
		},
		press: (key: Key) => input.emit("keypress", undefined, key),
		columns: () => columns,
		hold: () => {
			terminal.holds += 1;

			return () => {
				terminal.holds -= 1;
			};
		},
	};

	return terminal;
}
