// npm run evaluate: docs/design/evaluation/skill-measure/report.md

import path from "node:path";
import { parseArgs } from "node:util";
import { listCheckpoints } from "../src/evaluation/read-game.js";
import { writeReport } from "../src/evaluation/report.js";

const USAGE = "npm run evaluate -- <log file or folder>... [--at <checkpoint ID or latest>] [--list]";

function fail(error: string): void {
	console.error(error);
	process.exitCode = 1;
}

function list(paths: string[]): void {
	const result = listCheckpoints(paths);

	if (!result.ok) {
		fail(result.error);
	} else if (result.checkpoints.length === 0) {
		console.log("The game has no checkpoints, so its report can only cover all of it");
	} else {
		result.checkpoints.forEach(({ id, kind, turn, time }) => console.log(`${id}  turn ${String(turn).padEnd(4)} ${kind.padEnd(8)} ${time}`));
	}
}

function write(paths: string[], at: string | undefined): void {
	const result = writeReport(paths, at);

	if (result.ok) {
		result.warnings.forEach((warning) => console.error(warning));
		result.files.forEach((file) => console.log(`Wrote ${file}`));
	} else {
		fail(result.error);
	}
}

try {
	const { values, positionals } = parseArgs({ allowPositionals: true, options: { at: { type: "string" }, list: { type: "boolean" } } });
	// npm runs in the bridge's folder, so read paths from INIT_CWD.
	const paths = positionals.map((named) => path.resolve(process.env.INIT_CWD ?? process.cwd(), named));

	if (paths.length === 0) {
		fail(`Name the game's log files or their folder: ${USAGE}`);
	} else if (values.list) {
		list(paths);
	} else {
		write(paths, values.at);
	}
} catch (error) {
	// parseArgs throws on an option it doesn't know.
	fail(`${(error as Error).message}\n${USAGE}`);
}
