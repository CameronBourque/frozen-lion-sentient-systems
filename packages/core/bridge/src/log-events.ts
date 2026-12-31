// One definition for writers and readers: docs/design/core/bridge/logs.md

import { z } from "zod";
import { LIMITS } from "./config.js";
import type { Logger } from "./log.js";
import { ACTION_LEVEL, type LogLevel } from "./log-levels.js";
import { USAGE } from "./model/client.js";
import { RUN_MODE_NAMES } from "./model/run-modes.js";

const LIMIT = LIMITS.keyof();

const OUTCOME = {
	ok: z.boolean(),
	failure: z.string().optional().describe("Why it failed. Left out when it went through."),
};

// The name is in each record, so an old log needs no game to give it.
const NAMED_PLAYER = {
	player: z.number(),
	playerName: z.string().optional().describe("The player's name then. Left out when it couldn't be read, and in logs from before it was logged."),
};

const noteOf = <Tool extends string, Fields extends z.ZodRawShape>(tool: Tool, fields: Fields) => ({
	level: ACTION_LEVEL,
	fields: z.object({ tool: z.literal(tool), ...NAMED_PLAYER, ...fields, ...OUTCOME }),
});

export const LOG_EVENTS = {
	turn_ended: {
		level: "info",
		fields: z.object({ player: z.number(), turn: z.number() }),
	},
	checkpoint: {
		level: "info",
		fields: z.object({
			id: z.string().describe("The checkpoint ID that the game's next save takes."),
			before: z.array(z.string()).describe("The IDs before it on its branch, oldest first. After a save or a win, only its own. On a connect, the loaded save's and those of the saves and the wins since."),
		}),
	},
	state_size: {
		level: "info",
		fields: z.object({
			player: z.number(),
			turn: z.number(),
			stateBytes: z.number().describe("The state's bytes as the model reads it, with the tiles as rows. Logs from before the rows hold the bytes as the game sent them."),
			messageBytes: z.number().describe("The turn message's bytes, with the state in it."),
			sections: z.array(z.object({ name: z.string(), bytes: z.number() })).describe("Each section of the state, largest first."),
			again: z.literal(true).optional().describe("Whether the game started the turn again."),
			answer: z.literal(true).optional().describe("Whether it is an answer turn, outside the agent's own turn."),
		}),
	},
	action: {
		level: ACTION_LEVEL,
		fields: z.object({
			tool: z.string(),
			...NAMED_PLAYER,
			reason: z.string(),
			args: z.record(z.string(), z.unknown()).describe("The action's own fields, without the reason."),
			order: z.string().optional().describe("The specific action, for a tool that takes many, such as found_city for unit_action. Left out for other tools."),
			...OUTCOME,
		}),
	},
	plan: noteOf("update_plan", { plan: z.string() }),
	journal: noteOf("add_journal_entry", { turn: z.number(), entry: z.string() }),
	decision: noteOf("record_decision", {
		turn: z.number(),
		decision: z.string(),
		reason: z.string(),
		id: z.number().optional().describe("The decision's id. Left out when it wasn't saved."),
	}),
	decision_result: noteOf("record_result", { id: z.number().describe("The id of the decision it is the result of."), result: z.string() }),
	model_call: {
		level: "decisions",
		fields: z.object({
			player: z.number().optional().describe("The agent whose turn made the call. Left out by npm run ask, which plays no turn, and in logs from before it was logged."),
			mode: z.enum(RUN_MODE_NAMES).optional().describe("How the bridge ran the model. Left out in logs from before it was logged."),
			provider: z.string(),
			id: z.string(),
			...USAGE.shape,
			cost: z.number().optional().describe("In US dollars. Left out when the model has no price."),
		}),
	},
	turn_forced: {
		level: "warn",
		fields: z.object({ player: z.number(), reason: z.string(), limit: LIMIT }),
	},
	turn_stopped: {
		level: "warn",
		fields: z.object({
			player: z.number(),
			reason: z.string(),
			limit: LIMIT.optional().describe("The limit the turn reached. Left out when the turn stopped for another reason."),
			stopRun: z.literal(true).optional().describe("Whether the bridge stops too."),
		}),
	},
	metrics_failed: {
		level: "warn",
		fields: z.object({
			turn: z.number().optional().describe("Left out when the game's turn couldn't be read."),
			reason: z.string(),
			path: z.string().optional().describe("The metrics file, when it couldn't be written."),
		}),
	},
} satisfies Record<string, { level: LogLevel; fields: z.ZodObject }>;

export type LogEventName = keyof typeof LOG_EVENTS;

export type LogEventFields<Name extends LogEventName> = z.input<typeof LOG_EVENTS[Name]["fields"]>;

// So a test that watches a level's method sees its events.
const LEVEL_METHODS = {
	error: "error",
	warn: "warn",
	info: "info",
	decisions: "decision",
	debug: "debug",
} as const satisfies Record<LogLevel, keyof Logger>;

// From the table, so an event is always logged at the same level.
export function logEvent<Name extends LogEventName>(logger: Logger, event: Name, msg: string, fields: LogEventFields<Name>): void {
	logger[LEVEL_METHODS[LOG_EVENTS[event].level]](event, msg, fields);
}
