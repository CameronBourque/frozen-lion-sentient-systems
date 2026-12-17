// Checks that no full-line comment in the repo's Lua files is over 80 columns.
// Prints one line per problem as file:line: message, and exits 1 if there are
// any. The logic is in check.mjs.

import path from "node:path";
import { readAllowList } from "../../comment-rules/src/block-rule.mjs";
import { repoDocs } from "../../comment-rules/src/doc-path-rule.mjs";
import { readRepoFiles, report } from "../../repo-files/src/repo-files.mjs";
import { checkComments } from "./check.mjs";

const root = path.resolve(import.meta.dirname, "../../..");

report(checkComments(readRepoFiles(["*.lua"]), undefined, repoDocs(root), readAllowList()));
