// Imports nothing, for the page: docs/design/core/bridge/logs.md

// From quietest to noisiest.
export const LOG_LEVELS = ["error", "warn", "info", "decisions", "debug"] as const;

export type LogLevel = typeof LOG_LEVELS[number];

export const ACTION_LEVEL: LogLevel = "decisions";

export function writesLevel(loggerLevel: LogLevel, recordLevel: LogLevel): boolean {
	return LOG_LEVELS.indexOf(recordLevel) <= LOG_LEVELS.indexOf(loggerLevel);
}
