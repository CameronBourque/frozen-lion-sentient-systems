// App lines on stdin: docs/design/core/bridge-window/control/control-api.md

import { createInterface } from "node:readline";
import type { Readable } from "node:stream";
import type { Logger } from "../../log.js";
import type { Control } from "../control.js";

export function readAppInput(input: Readable, control: Pick<Control, "call">, logger: Logger): void {
	const lines = createInterface({ input });

	lines.on("line", (line) => {
		if (line.trim() === "quit") {
			void control.call("quit", { reason: "The app asked the bridge to quit" });
		} else {
			logger.warn("app_line_unknown", `Ignored a line from the app that the bridge doesn't know: ${line}`, { line });
		}
	});
	lines.once("close", () => void control.call("quit", { reason: "The app closed the bridge's input" }));
}
