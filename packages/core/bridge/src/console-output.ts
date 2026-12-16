// The lines the bridge prints to the console, held while a menu asks, so no
// line prints over it.
// docs/design/core/bridge-window/console/limits-menu.md#held-output has it.

// The console call for a line: errors and warnings go to stderr.
export type ConsoleLevel = "log" | "warn" | "error";

export interface ConsoleOutput {
	print: (line: string, level?: ConsoleLevel) => void;
	// Holds the lines until every hold is released, then prints them in order.
	// Returns the release.
	hold: () => () => void;
}

export function consoleOutput(write = (line: string, level: ConsoleLevel): void => console[level](line)): ConsoleOutput {
	const held: [string, ConsoleLevel][] = [];
	let holds = 0;

	const print = (line: string, level: ConsoleLevel = "log"): void => {
		if (holds > 0) {
			held.push([line, level]);
		} else {
			write(line, level);
		}
	};

	const hold = (): (() => void) => {
		holds += 1;

		return () => {
			holds -= 1;

			if (holds === 0) {
				held.splice(0).forEach(([line, level]) => write(line, level));
			}
		};
	};

	return { print, hold };
}
