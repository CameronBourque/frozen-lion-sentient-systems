// Reads the control events from the body of GET /events.
// docs/design/core/bridge-window/control/control-api.md has the stream.

import type { ControlEvent } from "../../../bridge/src/control/window/http.js";

// Yields each event as its blank line ends it, and ends with the stream. It
// reads the server-sent event lines the bridge writes: data lines join, and
// other fields and comments are skipped.
export async function* readEvents(response: Response): AsyncGenerator<ControlEvent> {
	if (!response.ok || response.body === null) {
		throw new Error(`The bridge answered ${response.status} to GET /events`);
	}

	let rest = "";
	let data: string[] = [];

	for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
		const lines = (rest + chunk).split(/\r?\n/);

		// A chunk can end inside a line, so the last part waits for the next.
		rest = lines.splice(-1).join("");

		for (const line of lines) {
			if (line.startsWith("data:")) {
				data.push(line.slice("data:".length).replace(/^ /, ""));
			} else if (line === "" && data.length > 0) {
				const event = parseEvent(data.join("\n"));

				data = [];

				if (event !== undefined) {
					yield event;
				}
			}
		}
	}
}

// One event that isn't JSON is skipped, so the feed goes on.
function parseEvent(text: string): ControlEvent | undefined {
	try {
		return JSON.parse(text) as ControlEvent;
	} catch (error) {
		console.warn(`Skipped an event from the bridge that isn't JSON: ${(error as Error).message}`);

		return undefined;
	}
}
