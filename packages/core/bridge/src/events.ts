// Turns the core mod's tagged lines into typed events.
// docs/design/core/mod/lines.md has the format.

import type { LogFields, Logger } from "./log.js";
import type { LogLevel } from "./log-levels.js";

const TAG = "[SENTIENTSYSTEMS]";

export type CoreEvent =
	// again is true when the game starts a turn that already started, as it
	// does when it cancels the end of the turn. A core mod before the game
	// turn was in the line sends no turn.
	| { type: "turn"; playerId: number; turn?: number; again: boolean }
	// An AI's leader screen waits on an agent player outside its turn, and the
	// AI turns wait for the answer.
	| { type: "session"; playerId: number }
	| { type: "version"; version: string }
	| { type: "loaded"; context: string }
	// The loading screen shows its button. Commands don't run until the click.
	| { type: "load_ready" }
	// The loading screen's button was clicked, by the player or the game, so
	// commands run from now on.
	| { type: "game_ready"; turn: number }
	// The player exited to the main menu on this turn. The socket stays open.
	| { type: "game_exit"; turn: number }
	// A team won on this turn, with the victory's type and the IDs of the
	// players on the winning team. The game pauses on its end screen.
	| { type: "game_over"; turn: number; victory: string; winners: number[] }
	// An agent player is out of the game on this turn, with the defeat's type.
	| { type: "agent_defeated"; playerId: number; turn: number; defeat: string }
	// A game option that slows an agent's turn is off, by its UserConfiguration
	// key.
	| { type: "option_off"; option: string }
	// A game event showed the effect of the action whose watch has the token.
	| { type: "action_done"; token: number }
	// A Lua error that SentientSystems_CatchErrors caught in a core mod event
	// handler.
	| { type: "error"; handler: string; message: string; traceback?: string };

// "untagged" is a line from the game or another mod. "invalid" is a tagged line
// the bridge can't read, such as a kind from a newer core mod, with the reason.
export type ParseResult =
	| { result: "event"; event: CoreEvent }
	| { result: "untagged" }
	| { result: "invalid"; reason: string };

interface Kind {
	name: string;
	example: string;
	// Returns the event, or the reason the arguments are wrong.
	parse: (args: string[]) => CoreEvent | string;
}

const PLAYER_ID = /^\d+$/;
// A game turn, from Game.GetCurrentGameTurn().
const TURN = /^\d+$/;
// A release version, with an optional suffix. A mod with no version prints
// "nil".
const VERSION = /^\d+\.\d+\.\d+(-[\w.]+)?$/;
// A Lua state's name, from ContextPtr:GetID().
const CONTEXT = /^\w+$/;
// A watch's token, from the core mod's counter.
const TOKEN = /^\d+$/;
// An event handler's name.
const HANDLER = /^\w+$/;
// A victory's or a defeat's type, from the game's Victories or Defeats table.
const END_TYPE = /^[A-Z_]+$/;
// A game option's key in UserConfiguration.
const OPTION = /^\w+$/;
// The escapes SentientSystems_CatchErrors writes, so an error with newlines
// fits on one line: "\\" for a backslash, "\n" for a newline, and "\p" for a
// percent sign, which the game's log would read as a printf format code.
const ESCAPE = /\\([\\np])/g;
const ESCAPED = { n: "\n", p: "%", "\\": "\\" } as const;
// The line the game's Lua puts between an error and its stack trace.
const TRACEBACK = "\nstack traceback:\n";
// The game's folder, in both the My Games folder and the install folder. A Lua
// error's paths are cut to start here, so they're shorter and don't hold the
// user's name. The name has no regex special characters, so the pattern below
// uses it as it is.
const GAME_NAME = "Sid Meier's Civilization VI";
const GAME_FOLDER = `${GAME_NAME}\\`;
// A path from its drive to the game's folder. Each folder is one name and a
// backslash, so the lazy match stops at the first game folder.
const DRIVE = String.raw`[A-Za-z]:\\`;
const FOLDER = String.raw`[^\\\n]*\\`;
const GAME_PATH = new RegExp(String.raw`${DRIVE}(?:${FOLDER})*?${GAME_NAME}\\`, "g");

// Reads "ERROR <handler> <message>". The message is the rest of the line,
// spaces and tabs included.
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

// "<playerID> <turn>", then "again" for a turn started again. An older core
// mod sends no turn.
function parseTurn(args: string[]): CoreEvent | string {
	const again = args.at(-1) === "again";
	const [player, turn, ...rest] = again ? args.slice(0, -1) : args;

	if (!PLAYER_ID.test(player ?? "") || rest.length > 0 || (turn !== undefined && !PLAYER_ID.test(turn))) {
		return `AGENT_TURN needs a player ID, the turn, and an optional "again", and got "${args.join(" ")}"`;
	}

	return { type: "turn", playerId: Number(player), ...(turn === undefined ? {} : { turn: Number(turn) }), again };
}

// "<turn> <victory> <playerID>...", with at least one winner.
function parseGameOver(args: string[]): CoreEvent | string {
	const [turn = "", victory = "", ...winners] = args;

	if (!TURN.test(turn) || !END_TYPE.test(victory) || winners.length === 0 || !winners.every((id) => PLAYER_ID.test(id))) {
		return `GAME_OVER needs the turn, the victory, and the winners' player IDs, and got "${args.join(" ")}"`;
	}

	return { type: "game_over", turn: Number(turn), victory, winners: winners.map(Number) };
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
		example: "[SENTIENTSYSTEMS] LOAD_READY",
		parse: (args) => args.length === 0
			? { type: "load_ready" }
			: `LOAD_READY takes nothing after it, and got "${args.join(" ")}"`,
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
		name: "GAME_OVER",
		example: "[SENTIENTSYSTEMS] GAME_OVER 91 VICTORY_CULTURE 0",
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

// The name and colon the tuner puts before a state's prints.
const STATE_PREFIX = /^\w+: /;

// Removes the state prefix from a line of the client's output events. Main
// State's prints have no prefix, and neither do the later lines of a print with
// a newline, so those come back unchanged.
export function stripState(line: string): string {
	return line.replace(STATE_PREFIX, "");
}

// What the bridge logs for an event: its level, its event name, a message, and
// its fields.
export interface EventLog {
	level: LogLevel;
	event: string;
	msg: string;
	fields: LogFields;
}

// A log record's turn field, left out when the signal named no turn.
export function turnField(turn: number | undefined): { turn?: number } {
	return turn === undefined ? {} : { turn };
}

// "Player 0's turn 54", or "Player 0's turn" from an older core mod.
export function turnName({ playerId, turn }: { playerId: number; turn?: number }): string {
	return `Player ${playerId}'s turn${turn === undefined ? "" : ` ${turn}`}`;
}

// "player 0", or "players 0 and 1" for a team.
function playersName(ids: number[]): string {
	return ids.length === 1 ? `player ${ids[0]}` : `players ${ids.slice(0, -1).join(", ")} and ${ids.at(-1)}`;
}

function describeEvent(event: CoreEvent): EventLog {
	switch (event.type) {
		case "turn":
			return event.again
				? { level: "info", event: "turn", msg: `${turnName(event)} started again, because the game cancelled its end`, fields: { playerId: event.playerId, ...turnField(event.turn), again: true } }
				: { level: "info", event: "turn", msg: `${turnName(event)} started`, fields: { playerId: event.playerId, ...turnField(event.turn) } };
		case "session":
			return { level: "info", event: "session", msg: `A leader screen waits on player ${event.playerId}'s answer outside its turn`, fields: { playerId: event.playerId } };
		case "version":
			return { level: "info", event: "core_version", msg: `Core mod version is ${event.version}`, fields: { version: event.version } };
		case "loaded":
			return { level: "info", event: "core_loaded", msg: `Core mod loaded in the ${event.context} state`, fields: { state: event.context } };
		case "load_ready":
			return { level: "info", event: "load_ready", msg: "The game has loaded, and waits for the click on the loading screen's button", fields: {} };
		case "game_ready":
			return { level: "info", event: "game_ready", msg: `The game is ready on turn ${event.turn}`, fields: { turn: event.turn } };
		case "game_exit":
			return { level: "info", event: "game_exit", msg: `The player exited to the main menu on turn ${event.turn}`, fields: { turn: event.turn } };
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
				fields: { playerId: event.playerId, turn: event.turn, defeat: event.defeat },
			};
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
				// A missing traceback stays out of the record.
				fields: { handler: event.handler, message: event.message, ...(event.traceback === undefined ? {} : { traceback: event.traceback }) },
			};
	}
}

// Parses a line with no state prefix.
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

// chooseLogFile runs before the event is logged, so a handler that starts a
// new log file puts the event's own line in the new file. onEvent runs after,
// so what the bridge does about a line is logged after the line.
export interface LineHandlers {
	chooseLogFile?: (event: CoreEvent) => void;
	onEvent?: (event: CoreEvent) => void;
}

// Reads one line from the game, from an output event or from a command's
// result. Logs the event and returns it, warns about a tagged line that doesn't
// parse, and ignores an untagged line.
export function readLine(line: string, logger: Logger, handlers: LineHandlers = {}): CoreEvent | undefined {
	const parsed = parseLine(stripState(line));

	if (parsed.result === "event") {
		handlers.chooseLogFile?.(parsed.event);

		const { level, event, msg, fields } = describeEvent(parsed.event);

		logger.log(level, event, msg, fields);
		handlers.onEvent?.(parsed.event);

		return parsed.event;
	}

	if (parsed.result === "invalid") {
		logger.warn("bad_line", `${parsed.reason}: ${line}`, { reason: parsed.reason, line });
	}

	return undefined;
}
