// Pattern check: docs/rules/code/lint.md

import { readRepoFiles, report } from "../../repo-files/src/repo-files.mjs";
import { checkPatterns } from "./check.mjs";

// The mods' Lua, without their tests, which run outside the game.
report(checkPatterns(readRepoFiles(["packages/*/mod/*.lua"], { keep: (p) => !p.includes("/Test/") })));
