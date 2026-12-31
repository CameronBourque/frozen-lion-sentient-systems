// Logs: docs/design/core/bridge/logs.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { type ConsoleLevel, type ConsoleOutput, consoleOutput } from "./console-output.js";
import { type LogLevel, writesLevel } from "./log-levels.js";

export const DEFAULT_LOG_LEVEL: LogLevel = "decisions";

export type LogFields = Record<string, unknown> & { time?: never; level?: never; event?: never; msg?: never };

export interface LogRecord {
	time: string;
	level: LogLevel;
	// A fixed name for each kind of line, so a filter skips the message.
	event: string;
	// Reads on its own, because the console prints only the time and this.
	msg: string;
	[field: string]: unknown;
}

export interface RecordPlace {
	path: string;
	offset: number;
}

// Errors and warnings go to stderr, so they show when stdout goes elsewhere.
const CONSOLE_LEVELS: Record<LogLevel, { label: string; level: ConsoleLevel }> = {
	error: { label: "error: ", level: "error" },
	warn: { label: "warning: ", level: "warn" },
	info: { label: "", level: "log" },
	decisions: { label: "", level: "log" },
	debug: { label: "", level: "log" },
};

function makeRecord(time: Date, level: LogLevel, event: string, msg: string, fields: LogFields = {}): LogRecord {
	return { time: time.toISOString(), level, event, msg, ...fields };
}

const REGEX_SPECIAL = /[.*+?^${}()|[\]\\]/g;
// Without it, home C:\Users\me would match the start of C:\Users\me2.
const FOLDER_END = String.raw`(?=[\\/]|$)`;

// Windows paths ignore case, so the match does too.
function hideHome(record: LogRecord, home: string): LogRecord {
	if (home === "") {
		return record;
	}

	const pattern = new RegExp(`${home.replace(REGEX_SPECIAL, String.raw`\$&`)}${FOLDER_END}`, "gi");

	return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, typeof value === "string" ? value.replace(pattern, "~") : value])) as LogRecord;
}

function formatConsole(record: LogRecord): string {
	return `${new Date(record.time).toLocaleTimeString("en-US")}  ${CONSOLE_LEVELS[record.level].label}${record.msg}`;
}

// No colons in the time, which Windows doesn't allow in file names.
export function logFilePath(configPath: string, time: Date): string {
	const pad = (value: number): string => String(value).padStart(2, "0");
	const date = `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`;
	const clock = `${pad(time.getHours())}${pad(time.getMinutes())}${pad(time.getSeconds())}`;

	return path.join(path.dirname(configPath), "logs", `${date}-${clock}.log`);
}

// Shares the log file's name, so a game's files pair up.
export function fileBesideLog(logFile: string, ending: string): string {
	return logFile.replace(/\.log$/, "") + ending;
}

type RecordListener = (record: LogRecord, place?: RecordPlace) => void;

export class Logger {
	// Set it again once the config file loads.
	level: LogLevel;
	// Undefined before openFile, and after a file can't be written.
	private file?: { path: string; fd: number; size: number };

	private readonly home: string;

	private readonly listeners = new Set<RecordListener>();

	// Held while a menu asks.
	private readonly output: Pick<ConsoleOutput, "print">;

	constructor(level: LogLevel = DEFAULT_LOG_LEVEL, home = os.homedir(), output: Pick<ConsoleOutput, "print"> = consoleOutput()) {
		this.level = level;
		this.home = home;
		this.output = output;
	}

	error(event: string, msg: string, fields?: LogFields): void {
		this.log("error", event, msg, fields);
	}

	warn(event: string, msg: string, fields?: LogFields): void {
		this.log("warn", event, msg, fields);
	}

	info(event: string, msg: string, fields?: LogFields): void {
		this.log("info", event, msg, fields);
	}

	decision(event: string, msg: string, fields?: LogFields): void {
		this.log("decisions", event, msg, fields);
	}

	debug(event: string, msg: string, fields?: LogFields): void {
		this.log("debug", event, msg, fields);
	}

	// A file that can't be opened warns and logs to the console only.
	openFile(file: string): void {
		this.closeFile();

		try {
			fs.mkdirSync(path.dirname(file), { recursive: true });
			const fd = fs.openSync(file, "a");

			this.file = { path: file, fd, size: fs.fstatSync(fd).size };
		} catch (error) {
			this.fileFailed(file, error);
		}
	}

	onRecord(listener: RecordListener): () => void {
		this.listeners.add(listener);

		return () => this.listeners.delete(listener);
	}

	get filePath(): string | undefined {
		return this.file?.path;
	}

	closeFile(): void {
		if (this.file) {
			fs.closeSync(this.file.fd);
			this.file = undefined;
		}
	}

	// Drops the file first, so the warning goes to the console only.
	private fileFailed(file: string, error: unknown): void {
		const reason = (error as Error).message;

		this.file = undefined;
		this.warn("log_file_failed", `Can't write the log file ${file}, so the bridge logs to the console only: ${reason}`, { path: file, reason });
	}

	// Synchronous, so lines stay in order and none is lost at exit.
	private writeFile(record: LogRecord): RecordPlace | undefined {
		if (!this.file) {
			return undefined;
		}

		const place = { path: this.file.path, offset: this.file.size };

		try {
			this.file.size += fs.writeSync(this.file.fd, `${JSON.stringify(record)}\n`);

			return place;
		} catch (error) {
			const { path: file, fd } = this.file;

			fs.closeSync(fd);
			this.fileFailed(file, error);

			return undefined;
		}
	}

	log(level: LogLevel, event: string, msg: string, fields?: LogFields): void {
		if (!writesLevel(this.level, level)) {
			return;
		}

		const record = hideHome(makeRecord(new Date(), level, event, msg, fields), this.home);
		const place = this.writeFile(record);

		this.listeners.forEach((listener) => listener(record, place));

		this.output.print(formatConsole(record), CONSOLE_LEVELS[level].level);
	}
}
