// Checks that the bridge's source exports only what another source file or
// script imports. Prints one line per problem as file:line: message, and exits
// 1 if there are any. The logic is in check.mjs.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { checkExports } from "./check.mjs";

const root = path.resolve(import.meta.dirname, "../../..");

// Committed files plus new files that git doesn't ignore, as check-docs lists
// them.
function read(...patterns) {
	const paths = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", ...patterns], { cwd: root, encoding: "utf8" })
		.split("\0")
		.filter((p) => p && fs.existsSync(path.join(root, p)));

	return Object.fromEntries(paths.map((p) => [p, fs.readFileSync(path.join(root, p), "utf8")]));
}

const SRC = "packages/core/bridge/src";

// Exports that stay with no other user, each with its reason.
const ALLOWED = {
	// The agent loop will call these.
	[`${SRC}/agents/prompt.ts`]: ["*"],
	// askMenu needs a terminal, so its tests call the parts that don't.
	[`${SRC}/model/menu.ts`]: ["*"],
};

// The bridge's scripts and the repo's scripts count as users, and so does the
// contract test, which checks the schemas against the Lua fixtures.
const users = read("packages/core/bridge/scripts/*", "scripts/*/src/*", "packages/core/bridge/test/contract.test.ts");
const { lines, exitCode } = checkExports(read(`${SRC}/*.ts`), users, ALLOWED);

for (const line of lines) console.log(line);

process.exitCode = exitCode;
