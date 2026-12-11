// Tests for events.ts.

import { describe, expect, test, vi } from "vitest";
import { readEvents } from "../src/events.js";

const STATUS = { type: "status", status: { phase: "idle" } };
const LOG = { type: "log", record: { level: "info", message: "Hello" } };

// A response whose body comes in the given chunks.
function streamed(...chunks: string[]): Response {
	const encoder = new TextEncoder();
	const body = new ReadableStream<Uint8Array>({
		start(controller) {
			for (const chunk of chunks) {
				controller.enqueue(encoder.encode(chunk));
			}

			controller.close();
		},
	});

	return new Response(body);
}

async function read(response: Response): Promise<unknown[]> {
	const events: unknown[] = [];

	for await (const event of readEvents(response)) {
		events.push(event);
	}

	return events;
}

describe("readEvents", () => {
	test("yields each event the bridge writes", async () => {
		const events = await read(streamed(`data: ${JSON.stringify(STATUS)}\n\ndata: ${JSON.stringify(LOG)}\n\n`));

		expect(events).toEqual([STATUS, LOG]);
	});

	test("joins an event split across chunks", async () => {
		const text = `data: ${JSON.stringify(STATUS)}\n\n`;
		const events = await read(streamed(text.slice(0, 10), text.slice(10, text.length - 1), text.slice(-1)));

		expect(events).toEqual([STATUS]);
	});

	test("joins a character split across chunks", async () => {
		const bytes = new TextEncoder().encode(`data: ${JSON.stringify({ type: "log", record: { message: "Zürich" } })}\n\n`);
		const split = bytes.indexOf(0xc3) + 1;
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(bytes.slice(0, split));
				controller.enqueue(bytes.slice(split));
				controller.close();
			},
		});

		expect(await read(new Response(body))).toEqual([{ type: "log", record: { message: "Zürich" } }]);
	});

	test("joins the data lines of one event, and reads CRLF lines", async () => {
		const events = await read(streamed("data: {\"type\":\r\ndata: \"status\"}\r\n\r\n"));

		expect(events).toEqual([{ type: "status" }]);
	});

	test("skips comments, other fields, and blank lines with no data", async () => {
		const events = await read(streamed(`: keep alive\n\nevent: status\nid: 1\ndata:${JSON.stringify(STATUS)}\n\n\n`));

		expect(events).toEqual([STATUS]);
	});

	test("drops an event the stream ends before its blank line", async () => {
		const events = await read(streamed(`data: ${JSON.stringify(STATUS)}\n\ndata: ${JSON.stringify(LOG)}\n`));

		expect(events).toEqual([STATUS]);
	});

	test("warns and skips an event that isn't JSON", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
		const events = await read(streamed(`data: {oops\n\ndata: ${JSON.stringify(LOG)}\n\n`));

		expect(events).toEqual([LOG]);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining("isn't JSON"));
		warn.mockRestore();
	});

	test("throws when the bridge refuses the request", async () => {
		await expect(read(new Response("Unauthorized", { status: 401 }))).rejects.toThrow("The bridge answered 401 to GET /events");
	});

	test("throws when the response has no body", async () => {
		await expect(read(new Response(null))).rejects.toThrow("The bridge answered 200 to GET /events");
	});
});
