// DLL build and its tests: packages/agents/README.md

import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";

// The DLL is for the Windows game, and MSVC builds it.
if (process.platform !== "win32") {
	console.error("build:dll runs on Windows only.");
	process.exit(1);
}

const source = path.resolve(import.meta.dirname, "..");
const build = path.join(source, "build");

// Visual Studio has a CMake of its own that isn't on the PATH.
function findCmake() {
	if (spawnSync("cmake", ["--version"]).status === 0) return "cmake";

	const vswhere = path.join(process.env["ProgramFiles(x86)"], "Microsoft Visual Studio", "Installer", "vswhere.exe");
	const found = spawnSync(vswhere, ["-latest", "-products", "*", "-find", "Common7/IDE/CommonExtensions/Microsoft/CMake/CMake/bin/cmake.exe"], { encoding: "utf8" });

	return found.stdout?.split(/\r?\n/)[0] || undefined;
}

const cmake = findCmake();

if (!cmake) {
	console.error("No CMake found. Install Visual Studio with \"Desktop development with C++\".");
	process.exit(1);
}

const ctest = cmake === "cmake" ? "ctest" : path.join(path.dirname(cmake), "ctest.exe");

try {
	execFileSync(cmake, ["-S", source, "-B", build], { stdio: "inherit" });
	execFileSync(cmake, ["--build", build, "--config", "Release"], { stdio: "inherit" });
	execFileSync(ctest, ["--test-dir", build, "-C", "Release", "--output-on-failure"], { stdio: "inherit" });
} catch (error) {
	process.exit(error.status ?? 1);
}
