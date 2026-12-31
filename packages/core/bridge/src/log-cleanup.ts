// Log cleanup: docs/design/core/bridge/log-cleanup.md

import fs from "node:fs";
import path from "node:path";
import type { CoreEvent } from "./events.js";
import type { Logger } from "./log.js";
import { metricsFilePath } from "./metrics/metrics-file.js";
import { replayFilePath } from "./metrics/replay.js";
import { findUnsavedLogs } from "./unsaved-logs.js";

type CleanupLogger = Pick<Logger, "info" | "warn" | "filePath">;

export interface LogCleanup {
	onEvent: (event: CoreEvent) => void;
	onConnect: () => void;
}

// The log goes last, so a failure leaves it for the next cleanup.
function deleteLog(file: string, logger: CleanupLogger): boolean {
	try {
		[metricsFilePath(file), replayFilePath(file), file].forEach((name) => fs.rmSync(name, { force: true }));

		return true;
	} catch (error) {
		// fs only throws Errors.
		const reason = (error as Error).message;

		logger.warn("log_cleanup_failed", `Can't delete the log ${file} of unsaved play: ${reason}`, { path: file, reason });

		return false;
	}
}

function deleteUnsavedLogs(logger: CleanupLogger): void {
	const open = logger.filePath;

	if (open === undefined) {
		return;
	}

	const unsaved = findUnsavedLogs(path.dirname(open));

	if (!unsaved.ok) {
		logger.warn("log_cleanup_failed", `Deleted no logs: ${unsaved.error}`, { reason: unsaved.error });

		return;
	}

	const deleted = unsaved.files.filter((file) => file !== open && deleteLog(file, logger)).length;

	if (deleted > 0) {
		logger.info("logs_deleted", `Deleted ${deleted} log ${deleted === 1 ? "file" : "files"} with no play that a save or a win kept`, { files: deleted });
	}
}

// Waits for the connect, since a busy bridge loses lines at the reset.
export function createLogCleanup(logger: CleanupLogger): LogCleanup {
	let isDue = false;

	return {
		onEvent: (event) => {
			if (event.type === "load_ready") {
				isDue = event.start === "new";
			}
		},
		onConnect: () => {
			if (isDue) {
				isDue = false;
				deleteUnsavedLogs(logger);
			}
		},
	};
}
