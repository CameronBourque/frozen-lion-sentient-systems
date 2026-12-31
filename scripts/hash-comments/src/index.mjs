// Hash comment check, for # comments: docs/rules/code/lint.md

import path from "node:path";
import { repoDocs } from "../../comment-rules/src/doc-path-rule.mjs";
import { readRepoFiles, report } from "../../repo-files/src/repo-files.mjs";
import { checkComments } from "./check.mjs";

const root = path.resolve(import.meta.dirname, "../../..");

report(checkComments(readRepoFiles(["*.yml", "*.yaml", "*CMakeLists.txt", "*.cmake"]), repoDocs(root)));
