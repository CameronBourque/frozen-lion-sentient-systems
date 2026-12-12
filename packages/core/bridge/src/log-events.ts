// The log events that the evaluator reads back, each with its level and the
// schema of its fields, so the code that writes an event and the code that
// reads it share one definition. docs/design/core/bridge/logs.md has the log.

import { z } from "zod";
import { LIMITS } from "./config.js";
import type { Logger } from "./log.js";
import { ACTION_LEVEL, type LogLevel } from "./log-levels.js";
import { USAGE } from "./model/client.js";
import { RUN_MODE_NAMES } from "./model/providers/provider.js";

const LIMIT = LIMITS.keyof();

export const LOG_EVENTS = {
	turn_ended: {
		level: "info",
		fields: z.object({ player: z.number(), turn: z.number() }),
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
			player: z.number(),
			reason: z.string(),
			args: z.record(z.string(), z.unknown()).describe("The action's own fields, without the reason."),
			ok: z.boolean(),
			failure: z.string().optional().describe("Why the action failed. Left out when it went through."),
		}),
	},
	model_call: {
		level: "decisions",
		fields: z.object({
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

// The Logger method that writes each level, so a test that watches a level's
// method sees its events.
const LEVEL_METHODS = {
	error: "error",
	warn: "warn",
	info: "info",
	decisions: "decision",
	debug: "debug",
} as const satisfies Record<LogLevel, keyof Logger>;

// The level comes from the table, so an event is always logged at the same
// level.
export function logEvent<Name extends LogEventName>(logger: Logger, event: Name, msg: string, fields: LogEventFields<Name>): void {
	logger[LEVEL_METHODS[LOG_EVENTS[event].level]](event, msg, fields);
}
