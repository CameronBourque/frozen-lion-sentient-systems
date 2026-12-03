// Checks the mechanical parts of docs/rules/docs.md and docs/rules/writing.md.
// Prints one line per problem as file:line: rule: message, and exits 1 if there
// are any. The logic is in run.mjs.

import { readRepoFiles, report } from "../../repo-files/src/repo-files.mjs";
import { runChecks } from "./run.mjs";

// Every file, so links can point at any of them, but only the docs are read.
report(runChecks(readRepoFiles([], { readIf: (p) => p.endsWith(".md") })));
