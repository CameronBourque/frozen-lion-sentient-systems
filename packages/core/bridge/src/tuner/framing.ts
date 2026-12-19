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
	// Reads wait apart until a frame is whole, so its bytes are joined once.
	private reads: Buffer[] = [];
	private held = 0;

	push(chunk: Buffer): Frame[] {
		this.reads.push(chunk);
		this.held += chunk.length;

		const frames: Frame[] = [];

		while (this.held >= HEADER_BYTES) {
			const length = this.front(HEADER_BYTES).readUInt32LE(0);

			// Checked once the header arrives, so a bad length fails at once.
			if (length > MAX_PAYLOAD_BYTES) {
				throw new FrameError(`Tuner frame length ${length} is over the ${MAX_PAYLOAD_BYTES}-byte limit`);
			}

			const end = HEADER_BYTES + length;

			if (this.held < end) {
				break;
			}

			const bytes = this.front(end);

			frames.push({
				tag: bytes.readInt32LE(4),
				strings: splitStrings(bytes.subarray(HEADER_BYTES, end)),
			});
			this.drop(end);
		}

		return frames;
	}

	// The first read, joined to the next ones until it holds `bytes` bytes.
	private front(bytes: number): Buffer {
		const first = this.reads[0] as Buffer;

		if (first.length >= bytes) {
			return first;
		}

		let count = 0;
		let joined = 0;

		while (joined < bytes) {
			joined += (this.reads[count] as Buffer).length;
			count++;
		}

		const last = this.reads[count - 1] as Buffer;
		const rest = last.subarray(last.length - (joined - bytes));
		const front = Buffer.concat(this.reads.slice(0, count), bytes);

		this.reads.splice(0, count, front, ...(rest.length > 0 ? [rest] : []));

		return front;
	}

	// Only called after front(bytes), so the first read holds them all.
	private drop(bytes: number): void {
		const rest = (this.reads[0] as Buffer).subarray(bytes);

		if (rest.length > 0) {
			this.reads[0] = rest;
		} else {
			this.reads.shift();
		}

		this.held -= bytes;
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
