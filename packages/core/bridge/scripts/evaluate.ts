// Writes one game's evaluation report next to its log file. Run it with
// `npm run evaluate -- <log file>`. Exits with code 1 if it writes no report.

import path from "node:path";
import { writeReport } from "../src/evaluation/report.js";

const argument = process.argv[2];

if (argument === undefined) {
	console.error("Name the game's log file: npm run evaluate -- <log file>");
	process.exitCode = 1;
} else {
	// npm runs the script in the bridge's folder, so a path is read from the
	// folder npm was started in.
	const result = writeReport(path.resolve(process.env.INIT_CWD ?? process.cwd(), argument));

	if (result.ok) {
		result.warnings.forEach((warning) => console.error(warning));
		result.files.forEach((file) => console.log(`Wrote ${file}`));
	} else {
		console.error(result.error);
		process.exitCode = 1;
	}
}
