// Doc check: docs/rules/docs.md#automated-check

import { readRepoFiles, report } from "../../repo-files/src/repo-files.mjs";
import { runChecks } from "./run.mjs";

// Every file, so links can point at any of them, but only the docs are read.
report(runChecks(readRepoFiles([], { readIf: (p) => p.endsWith(".md") })));
