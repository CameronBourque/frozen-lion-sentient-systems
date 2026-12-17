// Lua coverage: docs/rules/testing.md

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { checkCoverage } from "./summary.mjs";

const root = path.resolve(import.meta.dirname, "../../..");
// The folder that .luacov names for the stats and the report.
const folder = path.join(root, "coverage", "lua");

// luacov adds to an earlier run's stats, so start with an empty folder.
fs.rmSync(folder, { recursive: true, force: true });
fs.mkdirSync(folder, { recursive: true });

// LuaRocks installs .bat files on Windows, which only a shell runs.
for (const command of ["busted --coverage", "luacov"]) {
	const { status } = spawnSync(command, { cwd: root, stdio: "inherit", shell: true });

	if (status !== 0) {
		console.error(`${command} exited with code ${status}.`);
		process.exit(1);
	}
}

const { summary, lines, exitCode } = checkCoverage(fs.readFileSync(path.join(folder, "luacov.report.out"), "utf8"));

// The CI job summary reads the table from this file.
if (summary !== null) fs.writeFileSync(path.join(folder, "summary.txt"), `${summary}\n`);

for (const line of lines) console.log(line);

process.exitCode = exitCode;
