// Reads the app's lines on stdin with --window, and quits when the app asks or
// goes away. docs/design/core/bridge-window/control.md#control-api has the
// design.

import { createInterface } from "node:readline";
import type { Readable } from "node:stream";
import type { Logger } from "../../log.js";
import type { Control } from "../runs.js";

// A quit line quits, and the end of the input quits too, since a closed pipe
// means the app exited or crashed. Any other line warns, and the bridge keeps
// running.
export function readAppInput(input: Readable, control: Pick<Control, "quit">, logger: Logger): void {
	const lines = createInterface({ input });

	lines.on("line", (line) => {
		if (line.trim() === "quit") {
			void control.quit("The app asked the bridge to quit");
		} else {
			logger.warn("app_line_unknown", `Ignored a line from the app that the bridge doesn't know: ${line}`, { line });
		}
	});
	lines.once("close", () => void control.quit("The app closed the bridge's input"));
}
