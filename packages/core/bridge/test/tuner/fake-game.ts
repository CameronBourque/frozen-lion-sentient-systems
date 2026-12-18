// A fake tuner socket that runs no Lua but acts out the marker wrapper.

import { EventEmitter, once } from "node:events";
import net from "node:net";
import { onTestFinished } from "vitest";
import { GameClient } from "../../src/game/client.js";
import { type ClientOptions, TunerClient } from "../../src/tuner/client.js";
import { encodeFrame, type Frame, FrameDecoder, Tag } from "../../src/tuner/framing.js";
import * as captured from "./captured.js";

// Returning undefined sends no reply, for timeout tests.
export interface CommandResult {
	output?: string[];
	error?: string;
	luaError?: string;
}

export interface ReceivedCommand {
	id: number | undefined;
	stateIndex: number;
	lua: string;
}

export type CommandHandler = (stateIndex: number, lua: string) => CommandResult | undefined;

// The s flag lets the Lua span lines.
const commandPattern = /^CMD:(\d+):(.*)$/s;
const wrapperPattern = new RegExp([
	"^\\(function\\(\\)",
	"print\\(\"@@ss:begin:(\\d+)\"\\)",
	"if ContextPtr and ContextPtr:GetID\\(\\) ~= \"([^\"]*)\" then .*",
	"local ok, err = pcall\\(function\\(\\)",
	"([\\s\\S]*)",
	"end\\)",
	"print\\(.*\\)",
	"end\\)\\(\\)$",
].join("\n"));

export class FakeGame extends EventEmitter {
	readonly received: Frame[] = [];
	readonly commands: ReceivedCommand[] = [];
	onCommand: CommandHandler = () => ({});
	// A test can change it, like a game that loads a new save.
	states: FakeState[] = captured.states;
	// So a test can drop the client while a request waits.
	readonly silentTags = new Set<number>();
	private client: net.Socket | undefined;

	private constructor(private readonly server: net.Server) {
		super();
	}

	// A test that restarts the game passes the old port.
	static async start(port = 0): Promise<FakeGame> {
		const server = net.createServer();
		const game = new FakeGame(server);

		// The game takes one client at a time.
		server.maxConnections = 1;
		server.on("connection", (socket) => game.accept(socket));
		server.listen(port, "127.0.0.1");
		await once(server, "listening");

		return game;
	}

	get port(): number {
		return (this.server.address() as net.AddressInfo).port;
	}

	async print(stateIndex: number, text: string): Promise<void> {
		await this.send(outputFrame(this.states, stateIndex, text));
	}

	// Waits for a client, which can see its connection before the fake does.
	async send(bytes: Buffer): Promise<void> {
		(await this.waitForClient()).write(bytes);
	}

	async dropClient(): Promise<void> {
		(await this.waitForClient()).destroy();
	}

	async close(): Promise<void> {
		// No wait, since a test may close the fake with no client on the way.
		this.client?.destroy();
		await new Promise((resolve) => this.server.close(resolve));
	}

	private async waitForClient(): Promise<net.Socket> {
		while (!this.client) {
			await once(this, "client");
		}

		return this.client;
	}

	private accept(socket: net.Socket): void {
		const decoder = new FrameDecoder();

		this.client = socket;
		// A client that resets the socket is normal in tests, not a failure.
		socket.on("error", () => {});
		socket.on("close", () => {
			this.client = undefined;
		});
		// A Buffer, since nothing here calls setEncoding.
		socket.on("data", (chunk: Buffer) => {
			for (const frame of decoder.push(chunk)) {
				this.received.push(frame);
				this.reply(socket, frame);
				this.emit("frame", frame);
			}
		});
		this.emit("client");
	}

	private reply(socket: net.Socket, frame: Frame): void {
		if (this.silentTags.has(frame.tag)) {
			return;
		}

		if (frame.tag === Tag.App) {
			socket.write(encodeFrame(Tag.App, captured.appReply));
		} else if (frame.tag === Tag.StateList) {
			socket.write(encodeFrame(Tag.StateList, this.states.flatMap(({ index, name }) => [String(index), name])));
		} else if (frame.tag === Tag.Command) {
			this.runCommand(socket, frame.strings[0] ?? "");
		}
	}

	private runCommand(socket: net.Socket, text: string): void {
		const match = commandPattern.exec(text);

		if (!match) {
			return;
		}

		const stateIndex = Number(match[1]);
		const wrapped = wrapperPattern.exec(match[2]);
		const lua = wrapped ? wrapped[3] : match[2];
		const id = wrapped ? Number(wrapped[1]) : undefined;
		const state = this.states.find(({ index }) => index === stateIndex);

		this.commands.push({ id, stateIndex, lua });

		if (!state) {
			socket.write(encodeFrame(Tag.Command, ["ERR:Invalid Lua State"]));

			return;
		}

		const result = this.onCommand(stateIndex, lua);

		if (!result) {
			return;
		}

		const print = (line: string) => outputFrame(this.states, stateIndex, line);
		const output = (result.output ?? []).map(print);
		const frames: Buffer[] = [];

		if (result.error !== undefined) {
			// A syntax error fails before the wrapper's first print.
			frames.push(...(wrapped ? [] : output), encodeFrame(Tag.Command, [result.error]));
		} else if (wrapped && stateIndex !== 0 && (state.contextId ?? state.name) !== wrapped[2]) {
			// Main State has no ContextPtr.
			frames.push(print(`@@ss:begin:${id}`), print(`@@ss:end:${id}:state:${state.contextId ?? state.name}`), encodeFrame(Tag.Command, [""]));
		} else if (wrapped) {
			const ending = result.luaError === undefined ? "ok" : `error:${result.luaError}`;

			frames.push(print(`@@ss:begin:${id}`), ...output, print(`@@ss:end:${id}:${ending}`), encodeFrame(Tag.Command, [""]));
		} else {
			frames.push(...output, encodeFrame(Tag.Command, [""]));
		}

		// One write, as the game sends output and its reply in one segment.
		socket.write(Buffer.concat(frames));
	}
}

export interface FakeState {
	index: number;
	name: string;
	contextId?: string;
}

// The states of a game with the core mod loaded.
export const CORE_STATES = [{ index: 0, name: "Main State" }, { index: 130, name: "SentientSystemsCore_UI" }];

// Both close when the calling test ends, so a beforeEach can call it.
export function startGame(states: FakeState[] = CORE_STATES): Promise<{ game: FakeGame; client: GameClient }> {
	return startClient(states, (options) => new GameClient(options));
}

// For the preset, which still runs its Lua through the tuner client.
export function startTuner(states: FakeState[]): Promise<{ game: FakeGame; client: TunerClient }> {
	return startClient(states, (options) => new TunerClient(options));
}

async function startClient<Client extends GameClient | TunerClient>(
	states: FakeState[],
	makeClient: (options: ClientOptions) => Client,
): Promise<{ game: FakeGame; client: Client }> {
	const game = await FakeGame.start();

	game.states = states;

	// A short timeout, so a timeout test takes milliseconds.
	const client = makeClient({ port: game.port, retryDelayMs: 10, timeoutMs: 100 });

	onTestFinished(async () => {
		client.close();
		await game.close();
	});
	client.connect();
	await once(client, "connected");

	return { game, client };
}

function outputFrame(states: FakeState[], stateIndex: number, text: string): Buffer {
	const name = states.find(({ index }) => index === stateIndex)?.name;
	const prefix = stateIndex === 0 || !name ? "" : `${name}: `;

	return encodeFrame(Tag.Output, ["O", `${prefix}${text}`]);
}
