// Lua fixtures: docs/rules/testing.md

import fs from "node:fs";
import path from "node:path";

const folder = path.resolve(import.meta.dirname, "../../../packages/core/bridge/test/lua-fixtures");
// The top-level calls that Test/Game.lua records, which it names the same way.
const calls = ["GetGame", "GetState", "GetChoices", "GetTechTree", "GetCivicTree", "GetGovernorTree", "GetPlacement", "GetMetrics", "GetReplayData", "MoveUnit", "UnitAction", "GetChanged", "EndTurn", "GetCityRoutes", "GetGreatWorkMoves", "Lookup", "LookupPage", "LookupSections", "LookupSection"];

fs.rmSync(folder, { recursive: true, force: true });

for (const call of calls) fs.mkdirSync(path.join(folder, call), { recursive: true });
