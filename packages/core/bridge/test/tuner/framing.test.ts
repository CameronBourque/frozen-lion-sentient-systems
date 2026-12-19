// Tests: docs/findings/tuner/protocol.md#message-examples

import { describe, expect, test, vi } from "vitest";
import { encodeFrame, type Frame, FrameDecoder, Tag } from "../../src/tuner/framing.js";
import { appReply } from "./captured.js";

function hex(dump: string): Buffer {
	return Buffer.from(dump.replaceAll(" ", ""), "hex");
}

// Each captured message, with the tag and strings that make it.
const capturedFrames = [
	{ name: "connect", tag: Tag.App, strings: ["APP:"], bytes: "05000000 04000000 4150503a00" },
	{ name: "state list request", tag: Tag.StateList, strings: ["LSQ:"], bytes: "05000000 00000000 4c53513a00" },
	{
		name: "command in Main State",
		tag: Tag.Command,
		strings: ["CMD:0:print(\"hello\")"],
		bytes: "15000000 03000000 434d443a303a7072696e74282268656c6c6f222900",
	},
	{
		name: "command in InGame",
		tag: Tag.Command,
		strings: ["CMD:119:print(\"hello\")"],
		bytes: "17000000 03000000 434d443a3131393a7072696e74282268656c6c6f222900",
	},
	// A tag of -1 sets all four header bytes.
	{ name: "output", tag: Tag.Output, strings: ["O", "hello"], bytes: "08000000 ffffffff 4f0068656c6c6f00" },
	// A command that succeeds ends with one empty string.
	{ name: "command success", tag: Tag.Command, strings: [""], bytes: "01000000 03000000 00" },
];

describe("encodeFrame", () => {
	test.each(capturedFrames)("matches the captured $name frame", ({ tag, strings, bytes }) => {
		expect(encodeFrame(tag, strings)).toEqual(hex(bytes));
	});

	test("matches the captured connect reply's header", () => {
		// The findings list only this reply's first bytes.
		expect(encodeFrame(Tag.App, appReply).subarray(0, 13)).toEqual(hex("71000000 04000000 4369763600"));
	});

	test("counts payload bytes, not characters", () => {
		// "é" is two bytes in UTF-8, so the payload is 3 bytes with its null.
		expect(encodeFrame(Tag.Command, ["é"])).toEqual(hex("03000000 03000000 c3a900"));
	});

	test("writes an empty payload for no strings", () => {
		expect(encodeFrame(Tag.Command, [])).toEqual(hex("00000000 03000000"));
	});

	test("rejects a string with a null byte", () => {
		expect(() => encodeFrame(Tag.Command, ["CMD:0:a\0b"])).toThrow("A tuner frame string can't contain a null byte");
	});
});

describe("FrameDecoder", () => {
	// The largest payload the decoder waits for, 64 MiB.
	const LIMIT = 64 * 1024 * 1024;

	const stream = Buffer.concat(capturedFrames.map(({ bytes }) => hex(bytes)));
	const expected = capturedFrames.map(({ tag, strings }) => ({ tag, strings }));

	test.each(capturedFrames)("decodes the captured $name frame", ({ tag, strings, bytes }) => {
		expect(new FrameDecoder().push(hex(bytes))).toEqual([{ tag, strings }]);
	});

	test("decodes several frames from one read", () => {
		// The game sent an output frame and its tag 3 reply in one TCP segment.
		expect(new FrameDecoder().push(stream)).toEqual(expected);
	});

	test("decodes frames that arrive one byte at a time", () => {
		// One byte per read splits every header, payload, and boundary.
		const decoder = new FrameDecoder();
		const frames = [...stream].flatMap((byte) => decoder.push(Buffer.from([byte])));

		expect(frames).toEqual(expected);
	});

	test("decodes the connect reply split at each offset", () => {
		const bytes = encodeFrame(Tag.App, appReply);

		for (let offset = 0; offset < bytes.length; offset++) {
			const decoder = new FrameDecoder();

			expect(decoder.push(bytes.subarray(0, offset))).toEqual([]);
			expect(decoder.push(bytes.subarray(offset))).toEqual([{ tag: Tag.App, strings: appReply }]);
		}
	});

	test("joins a frame spread over many reads with one copy", () => {
		// A stash piece arrives in reads of 64 KiB: findings/tuner/printing.md.
		const text = "a".repeat(1_000_000);
		const bytes = Buffer.concat([encodeFrame(Tag.Output, ["O", text]), hex("00000000 03000000")]);
		const decoder = new FrameDecoder();
		const concat = vi.spyOn(Buffer, "concat");
		const frames: Frame[] = [];

		for (let start = 0; start < bytes.length; start += 64 * 1024) {
			frames.push(...decoder.push(bytes.subarray(start, start + 64 * 1024)));
		}

		expect(frames).toEqual([{ tag: Tag.Output, strings: ["O", text] }, { tag: Tag.Command, strings: [] }]);
		expect(concat).toHaveBeenCalledTimes(1);
		concat.mockRestore();
	});

	test("copies nothing for a frame inside one read", () => {
		const concat = vi.spyOn(Buffer, "concat");

		expect(new FrameDecoder().push(stream)).toEqual(expected);
		expect(concat).not.toHaveBeenCalled();
		concat.mockRestore();
	});

	test("keeps a multibyte character that is split across reads", () => {
		const decoder = new FrameDecoder();
		const bytes = encodeFrame(Tag.Output, ["O", "é"]);

		// Byte 10 starts the character, so this read ends inside it.
		expect(decoder.push(bytes.subarray(0, 11))).toEqual([]);
		expect(decoder.push(bytes.subarray(11))).toEqual([{ tag: Tag.Output, strings: ["O", "é"] }]);
	});

	test("decodes an empty payload as no strings", () => {
		expect(new FrameDecoder().push(hex("00000000 03000000"))).toEqual([{ tag: Tag.Command, strings: [] }]);
	});

	test("rejects a payload that doesn't end in a null byte", () => {
		// "O\0hello" with the last null missing.
		expect(() => new FrameDecoder().push(hex("07000000 ffffffff 4f0068656c6c6f"))).toThrow("Tuner frame payload doesn't end in a null byte");
	});

	test("waits for a frame at the length limit", () => {
		const header = Buffer.alloc(8);

		header.writeUInt32LE(LIMIT, 0);

		expect(new FrameDecoder().push(header)).toEqual([]);
	});

	test("rejects a length over the limit as soon as the header arrives", () => {
		const header = Buffer.alloc(8);

		header.writeUInt32LE(LIMIT + 1, 0);

		expect(() => new FrameDecoder().push(header)).toThrow(`Tuner frame length ${LIMIT + 1} is over the ${LIMIT}-byte limit`);
	});
});
