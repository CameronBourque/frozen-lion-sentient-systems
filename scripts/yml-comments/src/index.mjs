// Checks the doc paths in the comments of the repo's yml files. Prints one line
// per problem as file:line: message, and exits 1 if there are any. The logic is
// in check.mjs.

import path from "node:path";
import { readAllowList } from "../../comment-rules/src/block-rule.mjs";
import { repoDocs } from "../../comment-rules/src/doc-path-rule.mjs";
import { readRepoFiles, report } from "../../repo-files/src/repo-files.mjs";
import { checkComments } from "./check.mjs";

const root = path.resolve(import.meta.dirname, "../../..");

report(checkComments(readRepoFiles(["*.yml", "*.yaml"]), repoDocs(root), readAllowList()));
