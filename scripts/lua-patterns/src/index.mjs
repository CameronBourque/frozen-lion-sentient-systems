// Checks that no Lua pattern in the mods uses a character class. Prints one
// line per problem as file:line: message, and exits 1 if there are any. The
// logic is in check.mjs.

import { readRepoFiles, report } from "../../repo-files/src/repo-files.mjs";
import { checkPatterns } from "./check.mjs";

// The mods' Lua, without their tests, which run outside the game.
report(checkPatterns(readRepoFiles(["packages/*/mod/*.lua"], { keep: (p) => !p.includes("/Test/") })));
