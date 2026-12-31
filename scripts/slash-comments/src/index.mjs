// Slash comment check, for // and /* */ comments: docs/rules/code/lint.md

import path from "node:path";
import { repoDocs } from "../../comment-rules/src/doc-path-rule.mjs";
import { readRepoFiles, report } from "../../repo-files/src/repo-files.mjs";
import { checkComments } from "./check.mjs";

const root = path.resolve(import.meta.dirname, "../../..");
// Another project's code keeps its own comments.
const keep = (p) => !p.startsWith("packages/agents/dll/minhook/");

report(checkComments(readRepoFiles(["*.rs", "*.css", "*.cpp", "*.h", "*.S"], { keep }), repoDocs(root)));
