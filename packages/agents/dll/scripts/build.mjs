// DLL build and its tests: packages/agents/README.md

import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, rmSync } from "node:fs";
import path from "node:path";

const onWindows = process.platform === "win32";
const source = path.resolve(import.meta.dirname, "..");
const build = path.join(source, "build");
const sql = "SentientSystemsAgents_GameCore.sql";
const modSql = path.join(source, "..", "mod", "Data", sql);

// Visual Studio has a CMake of its own that isn't on the PATH.
function findCmake() {
	if (spawnSync("cmake", ["--version"]).status === 0) return "cmake";
	if (!onWindows) return undefined;

	const vswhere = path.join(process.env["ProgramFiles(x86)"], "Microsoft Visual Studio", "Installer", "vswhere.exe");
	const found = spawnSync(vswhere, ["-latest", "-products", "*", "-find", "Common7/IDE/CommonExtensions/Microsoft/CMake/CMake/bin/cmake.exe"], { encoding: "utf8" });

	return found.stdout?.split(/\r?\n/)[0] || undefined;
}

const cmake = findCmake();

if (!cmake) {
	console.error("No CMake found. docs/rules/code/cpp.md says what to install.");
	process.exit(1);
}

const ctest = cmake === "cmake" ? "ctest" : path.join(path.dirname(cmake), "ctest.exe");

try {
	// SQL with no DLL stops every game: docs/design/agents/dll/build.md#output
	rmSync(modSql, { force: true });

	execFileSync(cmake, ["-S", source, "-B", build, ...process.argv.slice(2)], { stdio: "inherit" });
	execFileSync(cmake, ["--build", build, "--config", "Release"], { stdio: "inherit" });

	if (onWindows) {
		execFileSync(ctest, ["--test-dir", build, "-C", "Release", "--output-on-failure"], { stdio: "inherit" });
		copyFileSync(path.join(source, sql), modSql);
	} else {
		console.log("Built the DLL. Its tests are Windows programs, so CI runs them. Only a build on Windows writes the SQL that names it.");
	}
} catch (error) {
	// A program that failed has shown its own errors.
	if (error.status === undefined) console.error(error.message);

	process.exit(error.status ?? 1);
}
