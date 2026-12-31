// Line format: docs/design/core/mod/lines/README.md

import { z } from "zod";
import type { LogFields, Logger } from "./log.js";
import { LOG_EVENTS, type LogEventFields } from "./log-events.js";
import type { LogLevel } from "./log-levels.js";
import { CHECKPOINT_ID } from "./memory/checkpoints.js";

const TAG = "[SENTIENTSYSTEMS]";

// The checkpoint ID that a save or a win used, and the one after it.
export interface UsedCheckpoint {
	checkpoint: string;
	next: string;
}

const GAME_START = z.enum(["new", "saved"]);

type GameStart = z.infer<typeof GAME_START>;

export type CoreEvent =
	// again counts the restarts. An older core mod may send no turn.
	| { type: "turn"; playerId: number; turn?: number; again: number }
	| { type: "session"; playerId: number }
	| { type: "version"; version: string }
	| { type: "loaded"; context: string }
	// An older core mod sends no start.
	| { type: "load_ready"; start?: GameStart }
	| { type: "game_ready"; turn: number }
	| { type: "game_exit"; turn: number }
	| { type: "game_saved"; used: UsedCheckpoint }
	| { type: "game_over"; turn: number; victory: string; winners: number[]; used?: UsedCheckpoint }
	| { type: "agent_defeated"; playerId: number; turn: number; defeat: string }
	| { type: "no_agents_left"; turn: number }
	| { type: "option_off"; option: string }
	| { type: "action_done"; token: number }
	| { type: "error"; handler: string; message: string; traceback?: string };

// "invalid" is a tagged line the bridge can't read, such as a newer kind.
export type ParseResult =
	| { result: "event"; event: CoreEvent }
	| { result: "untagged" }
	| { result: "invalid"; reason: string };

interface Kind {
	name: string;
	example: string;
	parse: (args: string[]) => CoreEvent | string;
}

const PLAYER_ID = /^\d+$/;
const TURN = /^\d+$/;
const COUNT = /^\d+$/;
// A mod with no version prints "nil".
const VERSION = /^\d+\.\d+\.\d+(-[\w.]+)?$/;
const CONTEXT = /^\w+$/;
const TOKEN = /^\d+$/;
const HANDLER = /^\w+$/;
const END_TYPE = /^[A-Z_]+$/;
const OPTION = /^\w+$/;
// \p is a percent sign, which the game's log reads as a printf code.
const ESCAPE = /\\([\\np])/g;
const ESCAPED = { n: "\n", p: "%", "\\": "\\" } as const;
const TRACEBACK = "\nstack traceback:\n";
// Paths are cut to start here, so they hold no user name.
const GAME_NAME = "Sid Meier's Civilization VI";
const GAME_FOLDER = `${GAME_NAME}\\`;
// One name and a backslash per folder, so the lazy match stops at the first.
const DRIVE = String.raw`[A-Za-z]:\\`;
const FOLDER = String.raw`[^\\\n]*\\`;
const GAME_PATH = new RegExp(String.raw`${DRIVE}(?:${FOLDER})*?${GAME_NAME}\\`, "g");

// The message is the rest of the line, spaces and tabs included.
function parseError(args: string[]): CoreEvent | string {
	const [handler = "", ...words] = args;
	const text = words.join(" ")
		.replace(ESCAPE, (_escape, character: keyof typeof ESCAPED) => ESCAPED[character])
		.replace(GAME_PATH, GAME_FOLDER);

	if (!HANDLER.test(handler) || text === "") {
		return `ERROR needs a handler name and a message, and got "${args.join(" ")}"`;
	}

	const split = text.indexOf(TRACEBACK);

	return split === -1
		? { type: "error", handler, message: text }
		: { type: "error", handler, message: text.slice(0, split), traceback: text.slice(split + TRACEBACK.length) };
}

function parseTurn(args: string[]): CoreEvent | string {
	const at = args.indexOf("again");
	const [player, turn, ...rest] = at === -1 ? args : args.slice(0, at);
	// An older core mod sends no count.
	const [count = "1", ...extra] = at === -1 ? ["0"] : args.slice(at + 1);

	if (!PLAYER_ID.test(player ?? "") || (turn !== undefined && !TURN.test(turn)) || !COUNT.test(count) || rest.length + extra.length > 0) {
		return `AGENT_TURN needs a player ID, the turn, and an optional "again" with its count, and got "${args.join(" ")}"`;
	}

	return { type: "turn", playerId: Number(player), ...(turn === undefined ? {} : { turn: Number(turn) }), again: Number(count) };
}

function parseUsed(ids: string[]): UsedCheckpoint | undefined {
	return ids.length === 2 && ids.every((id) => CHECKPOINT_ID.test(id)) ? { checkpoint: ids[0], next: ids[1] } : undefined;
}

function parseGameOver(args: string[]): CoreEvent | string {
	const at = args.indexOf("checkpoint");
	const [turn = "", victory = "", ...winners] = at === -1 ? args : args.slice(0, at);
	const used = at === -1 ? undefined : parseUsed(args.slice(at + 1));

	if (!TURN.test(turn) || !END_TYPE.test(victory) || winners.length === 0 || !winners.every((id) => PLAYER_ID.test(id)) || (at !== -1 && used === undefined)) {
		return `GAME_OVER needs the turn, the victory, the winners' player IDs, and an optional "checkpoint" with two IDs, and got "${args.join(" ")}"`;
	}

	return { type: "game_over", turn: Number(turn), victory, winners: winners.map(Number), ...(used === undefined ? {} : { used }) };
}

function parseLoadReady(args: string[]): CoreEvent | string {
	const start = GAME_START.optional().safeParse(args[0]);

	if (args.length > 1 || !start.success) {
		return `LOAD_READY needs "new" or "saved", and got "${args.join(" ")}"`;
	}

	return { type: "load_ready", ...startField(start.data) };
}

const KINDS: Kind[] = [
	{
		name: "AGENT_TURN",
		example: "[SENTIENTSYSTEMS] AGENT_TURN 0 54",
		parse: parseTurn,
	},
	{
		name: "AGENT_SESSION",
		example: "[SENTIENTSYSTEMS] AGENT_SESSION 0",
		parse: (args) => args.length === 1 && PLAYER_ID.test(args[0])
			? { type: "session", playerId: Number(args[0]) }
			: `AGENT_SESSION needs one player ID, and got "${args.join(" ")}"`,
	},
	{
		name: "CORE_VERSION",
		example: "[SENTIENTSYSTEMS] CORE_VERSION 0.1.0",
		parse: (args) => args.length === 1 && VERSION.test(args[0])
			? { type: "version", version: args[0] }
			: `CORE_VERSION needs one version, and got "${args.join(" ")}"`,
	},
	{
		name: "CORE_LOADED",
		example: "[SENTIENTSYSTEMS] CORE_LOADED SentientSystemsCore_UI",
		parse: (args) => args.length === 1 && CONTEXT.test(args[0])
			? { type: "loaded", context: args[0] }
			: `CORE_LOADED needs one state name, and got "${args.join(" ")}"`,
	},
	{
		name: "LOAD_READY",
		example: "[SENTIENTSYSTEMS] LOAD_READY new",
		parse: parseLoadReady,
	},
	{
		name: "GAME_READY",
		example: "[SENTIENTSYSTEMS] GAME_READY 1",
		parse: (args) => args.length === 1 && TURN.test(args[0])
			? { type: "game_ready", turn: Number(args[0]) }
			: `GAME_READY needs one turn, and got "${args.join(" ")}"`,
	},
	{
		name: "GAME_EXIT",
		example: "[SENTIENTSYSTEMS] GAME_EXIT 12",
		parse: (args) => args.length === 1 && TURN.test(args[0])
			? { type: "game_exit", turn: Number(args[0]) }
			: `GAME_EXIT needs one turn, and got "${args.join(" ")}"`,
	},
	{
		name: "GAME_SAVED",
		example: "[SENTIENTSYSTEMS] GAME_SAVED 6b360493-ce51-8f99-ac08-86d7a9590c5c 6b360495-c891-8959-a557-9dcf383a6d16",
		parse: (args) => {
			const used = parseUsed(args);

			return used === undefined ? `GAME_SAVED needs the save's checkpoint ID and the next one, and got "${args.join(" ")}"` : { type: "game_saved", used };
		},
	},
	{
		name: "GAME_OVER",
		example: "[SENTIENTSYSTEMS] GAME_OVER 91 VICTORY_CULTURE 0 checkpoint 6b360493-ce51-8f99-ac08-86d7a9590c5c 6b360495-c891-8959-a557-9dcf383a6d16",
		parse: parseGameOver,
	},
	{
		name: "AGENT_DEFEATED",
		example: "[SENTIENTSYSTEMS] AGENT_DEFEATED 0 40 DEFEAT_DEFAULT",
		parse: (args) => args.length === 3 && PLAYER_ID.test(args[0]) && TURN.test(args[1]) && END_TYPE.test(args[2])
			? { type: "agent_defeated", playerId: Number(args[0]), turn: Number(args[1]), defeat: args[2] }
			: `AGENT_DEFEATED needs a player ID, the turn, and the defeat, and got "${args.join(" ")}"`,
	},
	{
		name: "NO_AGENTS_LEFT",
		example: "[SENTIENTSYSTEMS] NO_AGENTS_LEFT 40",
		parse: (args) => args.length === 1 && TURN.test(args[0])
			? { type: "no_agents_left", turn: Number(args[0]) }
			: `NO_AGENTS_LEFT needs one turn, and got "${args.join(" ")}"`,
	},
	{
		name: "OPTION_OFF",
		example: "[SENTIENTSYSTEMS] OPTION_OFF QuickCombat",
		parse: (args) => args.length === 1 && OPTION.test(args[0])
			? { type: "option_off", option: args[0] }
			: `OPTION_OFF needs one option, and got "${args.join(" ")}"`,
	},
	{
		name: "ACTION_DONE",
		example: "[SENTIENTSYSTEMS] ACTION_DONE 4",
		parse: (args) => args.length === 1 && TOKEN.test(args[0])
			? { type: "action_done", token: Number(args[0]) }
			: `ACTION_DONE needs one token, and got "${args.join(" ")}"`,
	},
	{
		name: "ERROR",
		example: "[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated attempt to index a nil value",
		parse: parseError,
	},
];

const STATE_PREFIX = /^\w+: /;

// Main State's prints and a print's later lines have no prefix.
export function stripState(line: string): string {
	return line.replace(STATE_PREFIX, "");
}

export interface EventLog {
	level: LogLevel;
	event: string;
	msg: string;
	fields: LogFields;
}

function startField(start: GameStart | undefined): { start?: GameStart } {
	return start === undefined ? {} : { start };
}

export function turnField(turn: number | undefined): { turn?: number } {
	return turn === undefined ? {} : { turn };
}

export function turnName({ playerId, turn }: { playerId: number; turn?: number }): string {
	return `Player ${playerId}'s turn${turn === undefined ? "" : ` ${turn}`}`;
}

export function playersName(ids: number[]): string {
	return ids.length === 1 ? `player ${ids[0]}` : `players ${ids.slice(0, -1).join(", ")} and ${ids.at(-1)}`;
}

function describeUsed({ checkpoint, next }: UsedCheckpoint, what: string): EventLog {
	return {
		level: LOG_EVENTS.checkpoint.level,
		event: "checkpoint",
		msg: `${what} checkpoint ID ${checkpoint}, and its next save takes ${next}`,
		fields: { id: next, before: [checkpoint] } satisfies LogEventFields<"checkpoint">,
	};
}

function describeEvent(event: CoreEvent): EventLog {
	switch (event.type) {
		case "turn":
			return event.again > 0
				? { level: "info", event: "turn", msg: `${turnName(event)} started again, because the game cancelled its end`, fields: { player: event.playerId, ...turnField(event.turn), again: true } }
				: { level: "info", event: "turn", msg: `${turnName(event)} started`, fields: { player: event.playerId, ...turnField(event.turn) } };
		case "session":
			return { level: "info", event: "session", msg: `A leader screen waits on player ${event.playerId}'s answer outside its turn`, fields: { player: event.playerId } };
		case "version":
			return { level: "info", event: "core_version", msg: `Core mod version is ${event.version}`, fields: { version: event.version } };
		case "loaded":
			return { level: "info", event: "core_loaded", msg: `Core mod loaded in the ${event.context} state`, fields: { state: event.context } };
		case "load_ready":
			return { level: "info", event: "load_ready", msg: `${event.start === undefined ? "The" : `A ${event.start}`} game has loaded, and waits for the click on the loading screen's button`, fields: startField(event.start) };
		case "game_ready":
			return { level: "info", event: "game_ready", msg: `The game is ready on turn ${event.turn}`, fields: { turn: event.turn } };
		case "game_exit":
			return { level: "info", event: "game_exit", msg: `The player exited to the main menu on turn ${event.turn}`, fields: { turn: event.turn } };
		case "game_saved":
			return describeUsed(event.used, "The game saved with");
		case "game_over":
			return {
				level: "info",
				event: "game_over",
				msg: `The game ended on turn ${event.turn} with ${event.victory}, won by ${playersName(event.winners)}`,
				fields: { turn: event.turn, victory: event.victory, winners: event.winners },
			};
		case "agent_defeated":
			return {
				level: "info",
				event: "agent_defeated",
				msg: `Player ${event.playerId} was defeated on turn ${event.turn} with ${event.defeat}`,
				fields: { player: event.playerId, turn: event.turn, defeat: event.defeat },
			};
		case "no_agents_left":
			return { level: "info", event: "no_agents_left", msg: `No agent player is left alive on turn ${event.turn}`, fields: { turn: event.turn } };
		case "option_off":
			return {
				level: "warn",
				event: "option_off",
				msg: `The game option ${event.option} is off, so the agent's turns run slower. Turn it on in the game's Gameplay options`,
				fields: { option: event.option },
			};
		case "action_done":
			return { level: "debug", event: "action_done", msg: `The game showed the effect of the action with watch ${event.token}`, fields: { token: event.token } };
		case "error":
			return {
				level: "error",
				event: "core_error",
				msg: `Lua error in ${event.handler}: ${event.message}`,
				fields: { handler: event.handler, message: event.message, ...(event.traceback === undefined ? {} : { traceback: event.traceback }) },
			};
	}
}

// A win gets a checkpoint record too, as a save does.
function describeEvents(event: CoreEvent): EventLog[] {
	return [describeEvent(event), ...(event.type === "game_over" && event.used !== undefined ? [describeUsed(event.used, "The game was won with")] : [])];
}

export function parseLine(line: string): ParseResult {
	if (line !== TAG && !line.startsWith(`${TAG} `)) {
		return { result: "untagged" };
	}

	const [name = "", ...args] = line.slice(TAG.length + 1).split(" ");
	const kind = KINDS.find((candidate) => candidate.name === name);

	if (!kind) {
		return { result: "invalid", reason: name === "" ? "The line has no kind" : `${name} is not a known kind` };
	}

	const parsed = kind.parse(args);

	return typeof parsed === "string" ? { result: "invalid", reason: parsed } : { result: "event", event: parsed };
}

// chooseLogFile runs first, so a new log file gets the event's own line.
export interface LineHandlers {
	chooseLogFile?: (event: CoreEvent) => void;
	onEvent?: (event: CoreEvent) => void;
}

export function readLine(line: string, logger: Logger, handlers: LineHandlers = {}): CoreEvent | undefined {
	const parsed = parseLine(stripState(line));

	if (parsed.result === "event") {
		handlers.chooseLogFile?.(parsed.event);

		describeEvents(parsed.event).forEach(({ level, event, msg, fields }) => logger.log(level, event, msg, fields));
		handlers.onEvent?.(parsed.event);

		return parsed.event;
	}

	if (parsed.result === "invalid") {
		logger.warn("bad_line", `${parsed.reason}: ${line}`, { reason: parsed.reason, line });
	}

	return undefined;
}
