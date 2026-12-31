// Test-only exports: docs/rules/code/lint.md

import { readRepoFiles, report } from "../../repo-files/src/repo-files.mjs";
import { checkExports } from "./check.mjs";

const SRC = "packages/core/bridge/src";

// Exports that stay with no other user, each with its reason.
const ALLOWED = {
	// The agent loop will call these.
	[`${SRC}/agents/prompt.ts`]: ["*"],
	// The log cleanup on a new game will call it.
	[`${SRC}/log-cleanup.ts`]: ["findUnsavedLogs"],
	// askMenu needs a terminal, so its tests call the parts that don't.
	[`${SRC}/model/menu.ts`]: ["*"],
};

// The contract test counts, since it checks schemas against fixtures.
const users = readRepoFiles(["packages/core/bridge/scripts/*", "scripts/*/src/*", "packages/core/app/ui/src/*", "packages/core/bridge/test/contract.test.ts"]);

report(checkExports(readRepoFiles([`${SRC}/*.ts`]), users, ALLOWED));
