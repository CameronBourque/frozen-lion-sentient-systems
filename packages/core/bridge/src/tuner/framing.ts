// Frames: docs/findings/tuner/protocol.md#frame-format

// A reply carries the tag of its request.
export const Tag = {
	StateList: 0,
	Command: 3,
	App: 4,
	Output: -1,
} as const;

export interface Frame {
	tag: number;
	strings: string[];
}

const HEADER_BYTES = 8;

// The probe's largest output is 1 MB; a bigger length is a garbage header.
const MAX_PAYLOAD_BYTES = 64 * 1024 * 1024;

class FrameError extends Error {
	override name = "FrameError";
}

export function encodeFrame(tag: number, strings: readonly string[]): Buffer {
	// A null inside a string would end it early, and the game reads two.
	if (strings.some((text) => text.includes("\0"))) {
		throw new FrameError("A tuner frame string can't contain a null byte");
	}

	const payload = Buffer.from(strings.map((text) => `${text}\0`).join(""), "utf8");
	const header = Buffer.alloc(HEADER_BYTES);

	// Bytes, not characters, so multibyte text counts right.
	header.writeUInt32LE(payload.length, 0);
	header.writeInt32LE(tag, 4);

	return Buffer.concat([header, payload]);
}

// Make a new decoder for the new connection after a FrameError.
export class FrameDecoder {
	private pending = Buffer.alloc(0);

	push(chunk: Buffer): Frame[] {
		// Copying each read is fine at a few KB per reply.
		this.pending = Buffer.concat([this.pending, chunk]);

		const frames: Frame[] = [];

		while (this.pending.length >= HEADER_BYTES) {
			const length = this.pending.readUInt32LE(0);

			// Checked once the header arrives, so a bad length fails at once.
			if (length > MAX_PAYLOAD_BYTES) {
				throw new FrameError(`Tuner frame length ${length} is over the ${MAX_PAYLOAD_BYTES}-byte limit`);
			}

			const end = HEADER_BYTES + length;

			if (this.pending.length < end) {
				break;
			}

			frames.push({
				tag: this.pending.readInt32LE(4),
				strings: splitStrings(this.pending.subarray(HEADER_BYTES, end)),
			});
			this.pending = this.pending.subarray(end);
		}

		return frames;
	}
}

function splitStrings(payload: Buffer): string[] {
	// Without the null, the last string would be dropped with no sign.
	if (payload.length > 0 && payload.at(-1) !== 0) {
		throw new FrameError("Tuner frame payload doesn't end in a null byte");
	}

	// No UTF-8 character holds a null byte, so decoding first is safe.
	return payload.toString("utf8").split("\0").slice(0, -1);
}
