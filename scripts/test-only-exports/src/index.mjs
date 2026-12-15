// Checks that the bridge's source exports only what another source file or
// script imports. Prints one line per problem as file:line: message, and exits
// 1 if there are any. The logic is in check.mjs.

import { readRepoFiles, report } from "../../repo-files/src/repo-files.mjs";
import { checkExports } from "./check.mjs";

const SRC = "packages/core/bridge/src";

// Exports that stay with no other user, each with its reason.
const ALLOWED = {
	// The agent loop will call these.
	[`${SRC}/agents/prompt.ts`]: ["*"],
	// askMenu needs a terminal, so its tests call the parts that don't.
	[`${SRC}/model/menu.ts`]: ["*"],
	// The full-screen console will draw its rows.
	[`${SRC}/control/console/layout.ts`]: ["layoutScreen"],
};

// The bridge's scripts, the repo's scripts, and the bridge window's page count
// as users, and so does the contract test, which checks the schemas against
// the Lua fixtures.
const users = readRepoFiles(["packages/core/bridge/scripts/*", "scripts/*/src/*", "packages/core/app/ui/src/*", "packages/core/bridge/test/contract.test.ts"]);

report(checkExports(readRepoFiles([`${SRC}/*.ts`]), users, ALLOWED));
