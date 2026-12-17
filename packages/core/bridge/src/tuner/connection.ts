// Tuner connection: docs/design/core/bridge/tuner-client.md

import { EventEmitter } from "node:events";
import net from "node:net";
import { encodeFrame, type Frame, FrameDecoder } from "./framing.js";

const DEFAULT_PORT = 4318;

export interface ConnectionOptions {
	host?: string;
	port?: number;
	retryDelayMs?: number;
	maxRetryDelayMs?: number;
}

// "disconnected" fires for an attempt that never connected too.
export interface ConnectionEvents {
	connected: [];
	disconnected: [error: Error | undefined];
	retrying: [delayMs: number];
	frame: [frame: Frame];
}

export class TunerConnection extends EventEmitter<ConnectionEvents> {
	private readonly host: string;
	private readonly port: number;
	private readonly retryDelayMs: number;
	private readonly maxRetryDelayMs: number;
	private nextRetryDelayMs: number;
	private retryTimer: NodeJS.Timeout | undefined;
	private wanted = false;
	private socket: net.Socket | undefined;

	constructor(options: ConnectionOptions = {}) {
		super();
		this.host = options.host ?? "127.0.0.1";
		this.port = options.port ?? DEFAULT_PORT;
		// Doubles after each failed attempt, up to the maximum.
		this.retryDelayMs = options.retryDelayMs ?? 500;
		this.maxRetryDelayMs = options.maxRetryDelayMs ?? 10_000;
		this.nextRetryDelayMs = this.retryDelayMs;
	}

	get connected(): boolean {
		return this.socket?.readyState === "open";
	}

	connect(): void {
		this.wanted = true;
		// Tries at once, even during the wait before a retry.
		clearTimeout(this.retryTimer);
		this.open();
	}

	send(tag: number, strings: readonly string[]): void {
		if (this.socket?.readyState !== "open") {
			throw new Error("Not connected to the tuner");
		}

		this.socket.write(encodeFrame(tag, strings));
	}

	close(): void {
		this.wanted = false;
		clearTimeout(this.retryTimer);
		this.socket?.destroy();
	}

	private open(): void {
		if (this.socket) {
			return;
		}

		// A new decoder per socket, so old bytes can't join it.
		const decoder = new FrameDecoder();
		const socket = net.connect(this.port, this.host);
		let failure: Error | undefined;

		this.socket = socket;
		socket.on("connect", () => {
			this.nextRetryDelayMs = this.retryDelayMs;
			this.emit("connected");
		});
		// A Buffer, since nothing here calls setEncoding.
		socket.on("data", (chunk: Buffer) => {
			let frames: Frame[];

			try {
				frames = decoder.push(chunk);
			} catch (error) {
				// After a bad frame, the next one's start can't be found.
				socket.destroy(error as Error);

				return;
			}

			for (const frame of frames) {
				this.emit("frame", frame);
			}
		});
		// "close" always follows "error", so keep it for that event.
		socket.on("error", (error) => {
			failure = error;
		});
		socket.on("close", () => {
			this.socket = undefined;
			this.emit("disconnected", failure);

			// A disconnected listener may have called close().
			if (this.wanted) {
				this.scheduleRetry();
			}
		});
	}

	private scheduleRetry(): void {
		const delayMs = this.nextRetryDelayMs;

		this.nextRetryDelayMs = Math.min(delayMs * 2, this.maxRetryDelayMs);
		this.retryTimer = setTimeout(() => this.open(), delayMs);
		this.emit("retrying", delayMs);
	}
}
