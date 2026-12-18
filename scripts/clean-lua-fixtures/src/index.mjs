// Lua fixtures: docs/rules/testing.md

import fs from "node:fs";
import path from "node:path";

const folder = path.resolve(import.meta.dirname, "../../../packages/core/bridge/test/lua-fixtures");

fs.rmSync(folder, { recursive: true, force: true });
fs.mkdirSync(folder, { recursive: true });
