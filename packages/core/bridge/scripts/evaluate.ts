// npm run evaluate: docs/design/evaluation/skill-measure/report.md

import path from "node:path";
import { writeReport } from "../src/evaluation/report.js";

const paths = process.argv.slice(2);

if (paths.length === 0) {
	console.error("Name the game's log files or their folder: npm run evaluate -- <log file or folder>...");
	process.exitCode = 1;
} else {
	// npm runs in the bridge's folder, so read paths from INIT_CWD.
	const result = writeReport(paths.map((named) => path.resolve(process.env.INIT_CWD ?? process.cwd(), named)));

	if (result.ok) {
		result.warnings.forEach((warning) => console.error(warning));
		result.files.forEach((file) => console.log(`Wrote ${file}`));
	} else {
		console.error(result.error);
		process.exitCode = 1;
	}
}
