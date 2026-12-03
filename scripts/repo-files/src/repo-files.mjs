// Lists and reads the repo's files for the check scripts, and prints a check's
// result. Each check's entry file holds only its patterns and its check.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const REPO_ROOT = path.resolve(import.meta.dirname, "../../..");

// Returns each file that matches a git pathspec in `patterns`, keyed by its
// repo path. Lists committed files plus new files that git doesn't ignore, so
// local-only files are skipped. `keep(path)` drops paths. A path that
// `readIf(path)` rejects maps to null, for a check that only needs to know it
// exists.
export function readRepoFiles(patterns, { keep = () => true, readIf = () => true, root = REPO_ROOT } = {}) {
	// A committed file deleted from the working tree is still listed.
	const paths = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...patterns], { cwd: root, encoding: "utf8" })
		.split("\0")
		.filter((p) => p && keep(p) && fs.existsSync(path.join(root, p)));

	return Object.fromEntries(paths.map((p) => [p, readIf(p) ? fs.readFileSync(path.join(root, p), "utf8") : null]));
}

// Prints a check's lines and sets the exit code it returned.
export function report({ lines, exitCode }, { log = console.log, proc = process } = {}) {
	for (const line of lines) log(line);

	proc.exitCode = exitCode;
}
