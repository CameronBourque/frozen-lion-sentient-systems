// A fake terminal for the tests of code that reads keys.

import { PassThrough } from "node:stream";
import { type Key, type Terminal, lineDrawing } from "../../src/model/menu.js";

// readers counts the key readers, less the listener raw mode keeps.
export function fakeTerminal(columns?: number): Terminal & { output: string; raw: boolean[]; holds: number; interrupts: number; readers: () => number; press: (key: Key) => void } {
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
		interrupts: 0,
		interrupt: () => {
			terminal.interrupts += 1;
		},
		press: (key: Key) => input.emit("keypress", undefined, key),
		readers: () => input.listenerCount("keypress") - (terminal.raw.at(-1) === true ? 1 : 0),
		drawing: () => lineDrawing({
			write: (text: string) => {
				terminal.output += text;
			},
			columns: () => columns,
			hold: () => {
				terminal.holds += 1;

				return () => {
					terminal.holds -= 1;
				};
			},
		}),
	};

	return terminal;
}
