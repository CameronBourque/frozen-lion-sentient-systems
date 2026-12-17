// Tuner client: docs/design/core/bridge/tuner-client.md

import { EventEmitter } from "node:events";
import { type ConnectionOptions, TunerConnection } from "./connection.js";
import { type Frame, Tag } from "./framing.js";
import { type Ending, parseMarker, wrap } from "./wrapper.js";

export interface ClientOptions extends ConnectionOptions {
	timeoutMs?: number;
}

export interface LuaState {
	index: number;
	name: string;
}

export interface RunResult {
	lines: string[];
}

export class TunerLuaError extends Error {
	override name = "TunerLuaError";

	constructor(message: string, readonly lines: string[]) {
		super(message);
	}
}

export class TunerTimeoutError extends Error {
	override name = "TunerTimeoutError";
}

// Such as a mod's state when the mod is off or no game is loaded.
export class TunerMissingStateError extends Error {
	override name = "TunerMissingStateError";
}

class TunerStateError extends Error {
	override name = "TunerStateError";
}

// "output" is a print of no command, such as an event handler's.
export interface ClientEvents {
	connected: [];
	disconnected: [];
	output: [line: string];
}

const STALE = Symbol("stale");

interface Pending {
	tag: number;
	id: number | undefined;
	prefix: string;
	lines: string[];
	ending: Ending | undefined;
	resolve: (reply: Reply) => void;
	reject: (error: Error) => void;
	timer: NodeJS.Timeout | undefined;
}

interface Reply {
	frame: Frame;
	lines: string[];
	ending: Ending | undefined;
}

interface RequestOptions {
	id?: number;
	prefix?: string;
	timed?: boolean;
}

export class TunerClient extends EventEmitter<ClientEvents> {
	private readonly connection: TunerConnection;
	private readonly timeoutMs: number;
	private readonly pending: Pending[] = [];
	private readonly readyWaiters: (() => void)[] = [];
	private ready = false;
	private states: LuaState[] | undefined;
	// Each request starts after the last one settles.
	private queue: Promise<unknown> = Promise.resolve();
	private lastId = 0;
	private openCommand: Pending | undefined;

	constructor(options: ClientOptions = {}) {
		super();
		this.connection = new TunerConnection(options);
		this.timeoutMs = options.timeoutMs ?? 10_000;
		this.connection.on("connected", () => {
			// A failed handshake means a dropped socket, which retries.
			this.handshake().catch(() => {});
		});
		this.connection.on("frame", (frame) => this.receive(frame));
		this.connection.on("disconnected", () => this.drop());
	}

	connect(): void {
		this.connection.connect();
	}

	// A request sent while false waits for the game.
	get isConnected(): boolean {
		return this.ready;
	}

	close(): void {
		this.connection.close();
	}

	async listStates(): Promise<LuaState[]> {
		await this.whenReady();

		const reply = await this.enqueue(() => this.request(Tag.StateList, "LSQ:"));

		this.states = parseStates(reply.frame.strings);

		return this.states;
	}

	// For a load that may change the indexes while the connection stays up.
	forgetStates(): void {
		this.states = undefined;
	}

	// A new connection may follow a load that changed the indexes.
	async findState(name: string): Promise<LuaState> {
		const states = this.states ?? await this.listStates();
		const matches = states.filter((state) => state.name === name);

		if (matches.length === 0) {
			throw new TunerMissingStateError(`No Lua state is named ${name}`);
		}

		// SaveGameMenu is listed twice; one could be the wrong state.
		if (matches.length > 1) {
			throw new Error(`${matches.length} Lua states are named ${name}`);
		}

		return matches[0];
	}

	// A stale state list gets one more try, with a fresh list.
	async run(stateName: string, lua: string): Promise<RunResult> {
		for (let attempt = 0; attempt < 2; attempt++) {
			const result = await this.runOnce(stateName, lua);

			if (result !== STALE) {
				return result;
			}

			this.states = undefined;
		}

		throw new TunerStateError(`The Lua state ${stateName} moved again after a fresh state list`);
	}

	private async runOnce(stateName: string, lua: string): Promise<RunResult | typeof STALE> {
		const state = await this.findState(stateName);
		const id = ++this.lastId;
		// Main State is the only state whose prints have no prefix.
		const prefix = state.index === 0 ? "" : `${state.name}: `;
		const text = `CMD:${state.index}:${wrap(id, state.name, lua)}`;
		const { frame, lines, ending } = await this.enqueue(() => this.request(Tag.Command, text, { id, prefix }));
		const [result = ""] = frame.strings;

		// The index points at no state, as after a quit, or at another state.
		if (result === "ERR:Invalid Lua State" || ending?.kind === "state") {
			return STALE;
		}

		// A syntax error fails before the wrapper runs, so it has no markers.
		if (result.startsWith("ERR:")) {
			throw new TunerLuaError(result.slice("ERR:".length), lines);
		}

		if (ending?.kind === "error") {
			throw new TunerLuaError(ending.message, lines);
		}

		if (!ending) {
			throw new Error("The command ended without its end marker");
		}

		return { lines };
	}

	private async handshake(): Promise<void> {
		// No timeout, because nothing else can be sent until the game answers.
		await this.request(Tag.App, "APP:", { timed: false });
		this.ready = true;
		this.readyWaiters.splice(0).forEach((wake) => wake());
		this.emit("connected");
	}

	private async whenReady(): Promise<void> {
		if (!this.ready) {
			await new Promise<void>((resolve) => this.readyWaiters.push(resolve));
		}
	}

	private enqueue<T>(send: () => Promise<T>): Promise<T> {
		const result = this.queue.then(send);

		// A failed request must not stop the ones after it.
		this.queue = result.catch(() => {});

		return result;
	}

	private request(tag: number, text: string, options: RequestOptions = {}): Promise<Reply> {
		const { id, prefix = "", timed = true } = options;

		return new Promise((resolve, reject) => {
			// Send first, so pending holds only requests that went out.
			this.connection.send(tag, [text]);

			const request: Pending = {
				tag, id, prefix, lines: [], ending: undefined, resolve, reject, timer: undefined,
			};

			if (timed) {
				// Stays pending, so its late reply is dropped.
				request.timer = setTimeout(() => {
					reject(new TunerTimeoutError(`No reply from the tuner in ${this.timeoutMs} ms`));
				}, this.timeoutMs);
			}

			this.pending.push(request);
		});
	}

	private receive(frame: Frame): void {
		if (frame.tag === Tag.Output) {
			this.receiveOutput(frame.strings[1] ?? "");

			return;
		}

		const at = this.pending.findIndex((request) => request.tag === frame.tag);

		if (at === -1) {
			return;
		}

		const [request] = this.pending.splice(at, 1);

		clearTimeout(request.timer);

		request.resolve({ frame, lines: request.lines, ending: request.ending });
	}

	private receiveOutput(text: string): void {
		const marker = parseMarker(text);

		if (marker) {
			// A timed-out command's markers still arrive.
			const command = this.pending.find((request) => request.id === marker.id);

			if (marker.kind === "begin") {
				this.openCommand = command;
			} else {
				if (command) {
					command.ending = marker.ending;
				}

				this.openCommand = undefined;
			}

			return;
		}

		const command = this.openCommand;

		// A print with a newline is several lines; only the first has a prefix.
		if (command && text.startsWith(command.prefix)) {
			command.lines.push(...text.slice(command.prefix.length).split("\n"));
		} else {
			text.split("\n").forEach((line) => this.emit("output", line));
		}
	}

	private drop(): void {
		const wasReady = this.ready;

		this.ready = false;
		this.states = undefined;
		this.openCommand = undefined;
		this.pending.splice(0).forEach((request) => {
			clearTimeout(request.timer);
			request.reject(new Error("Disconnected from the tuner"));
		});

		// A socket that closes before the handshake was never connected.
		if (wasReady) {
			this.emit("disconnected");
		}
	}
}

function parseStates(strings: readonly string[]): LuaState[] {
	const states: LuaState[] = [];

	for (let at = 0; at + 1 < strings.length; at += 2) {
		states.push({ index: Number(strings[at]), name: strings[at + 1] });
	}

	return states;
}
