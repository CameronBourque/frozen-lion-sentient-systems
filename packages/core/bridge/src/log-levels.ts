// The log levels and their order, for the logger and for the bridge window's
// page, which bundles this file. It imports nothing.
// docs/design/core/bridge/logs.md has the levels.

// From quietest to noisiest. A logger writes the records at its level and every
// quieter level.
export const LOG_LEVELS = ["error", "warn", "info", "decisions", "debug"] as const;

export type LogLevel = typeof LOG_LEVELS[number];

// The level of an agent's actions and notes, which a player watches for.
export const ACTION_LEVEL: LogLevel = "decisions";

export function writesLevel(loggerLevel: LogLevel, recordLevel: LogLevel): boolean {
	return LOG_LEVELS.indexOf(recordLevel) <= LOG_LEVELS.indexOf(loggerLevel);
}
