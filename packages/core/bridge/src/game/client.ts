// Game client: docs/design/core/bridge/game-client.md

import { EventEmitter } from "node:events";
import type { z } from "zod";
import { describeIssues } from "../errors.js";
import { type ClientEvents, type ClientOptions, TunerClient, TunerLuaError, TunerMissingStateError, TunerTimeoutError } from "../tuner/client.js";
import { type LuaValue, luaCall } from "./lua.js";
import { GameMenu } from "./menu.js";

const CORE_STATE = "SentientSystemsCore_UI";

export type StashResult<T> =
	| { ok: true; value: T; bytes: number }
	| { ok: false; error: string };

export function isCoreMissing(error: unknown): boolean {
	return error instanceof TunerMissingStateError;
}

// retry follows only a missing state or a timeout, which may pass.
export function explainFailure(error: unknown, request: string, retry = ""): string {
	if (isCoreMissing(error)) {
		return `The core mod's state ${CORE_STATE} isn't loaded. Turn on Sentient Systems Core in Additional Content, then load a game${retry}`;
	}

	if (error instanceof TunerTimeoutError) {
		return `The game didn't answer the ${request} in time, maybe because a game is loading${retry}`;
	}

	if (error instanceof TunerLuaError) {
		return `The ${request} failed in the game: ${error.message.split("\n")[0]}`;
	}

	return `The ${request} failed: ${error instanceof Error ? error.message : String(error)}`;
}

export class GameClient extends EventEmitter<ClientEvents> {
	readonly menu: GameMenu;
	private readonly tuner: TunerClient;
	// The mod keeps one stash, so each read runs to its last piece first.
	private lastRead: Promise<unknown> = Promise.resolve();

	constructor(options: ClientOptions = {}) {
		super();
		this.tuner = new TunerClient(options);
		this.menu = new GameMenu(this.tuner);
		this.tuner.on("connected", () => this.emit("connected"));
		this.tuner.on("disconnected", () => this.emit("disconnected"));
		this.tuner.on("output", (line) => this.emit("output", line));
	}

	connect(): void {
		this.tuner.connect();
	}

	close(): void {
		this.tuner.close();
	}

	get isConnected(): boolean {
		return this.tuner.isConnected;
	}

	forgetStates(): void {
		this.tuner.forgetStates();
	}

	// A failure comes back as an error, not an exception.
	async call<T>(name: string, args: LuaValue[], schema: z.ZodType<T>, what: string): Promise<StashResult<T>> {
		let json: string;

		try {
			json = await this.readInTurn(luaCall(name, args));
		} catch (error) {
			return { ok: false, error: explainFailure(error, `${what} request`) };
		}

		let value: unknown;

		try {
			value = JSON.parse(json);
		} catch (error) {
			return { ok: false, error: `The core mod's ${what} JSON isn't valid: ${(error as Error).message}` };
		}

		const parsed = schema.safeParse(value);

		if (!parsed.success) {
			return { ok: false, error: `The core mod's ${what} JSON doesn't match the schema: ${describeIssues(parsed.error, `the ${what}`).join("; ")}` };
		}

		return { ok: true, value: parsed.data, bytes: Buffer.byteLength(json) };
	}

	async lines(name: string, args: LuaValue[] = []): Promise<string[]> {
		return this.run(luaCall(name, args));
	}

	// A missing core state means a load is under way.
	async answers(): Promise<boolean> {
		try {
			await this.run("return");

			return true;
		} catch (error) {
			return error instanceof TunerLuaError;
		}
	}

	private async run(lua: string): Promise<string[]> {
		return (await this.tuner.run(CORE_STATE, lua)).lines;
	}

	private readInTurn(call: string): Promise<string> {
		const read = this.lastRead.then(() => this.readPieces(call));

		// A failed read must not stop the ones after it.
		this.lastRead = read.catch(() => {});

		return read;
	}

	// The mod escapes each newline, so the pieces join with nothing between.
	private async readPieces(call: string): Promise<string> {
		const lines = await this.run(`SentientSystems_Stash(${call})`);
		const count = Number(lines.at(-1));

		if (lines.length !== 1 || !Number.isInteger(count) || count < 1) {
			throw new Error(`SentientSystems_Stash printed ${JSON.stringify(lines)}, not a piece count`);
		}

		const pieces: string[] = [];

		for (let piece = 1; piece <= count; piece++) {
			pieces.push((await this.lines("SentientSystems_PrintPiece", [piece])).join(""));
		}

		return pieces.join("");
	}
}
