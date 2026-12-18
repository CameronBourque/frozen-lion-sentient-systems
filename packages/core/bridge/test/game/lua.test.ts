// Tests: docs/design/core/bridge/game-client.md#lua-text

import { describe, expect, test } from "vitest";
import { luaCall } from "../../src/game/lua.js";

describe("luaCall", () => {
	test("writes a call with no arguments", () => {
		expect(luaCall("SentientSystems_LookupSections", [])).toBe("SentientSystems_LookupSections()");
	});

	test("writes numbers, booleans, and nil", () => {
		expect(luaCall("F", [3, -1.5, true, false, null, undefined])).toBe("F(3, -1.5, true, false, nil, nil)");
	});

	test("escapes quotes, backslashes, and control characters as \\ddd", () => {
		expect(luaCall("F", ["\"a\\b\nc\u0001\u007f"])).toBe("F(\"\\034a\\092b\\010c\\001\\127\")");
	});

	test("keeps text in other languages as it is", () => {
		expect(luaCall("F", ["Warak’aq"])).toBe("F(\"Warak’aq\")");
	});

	test("writes a list as a table", () => {
		expect(luaCall("F", [["A", 2], []])).toBe("F({\"A\", 2}, {})");
	});

	test("writes a record as a table and leaves out an undefined field", () => {
		expect(luaCall("F", [{ type: "R", target: 0, against: false, option: undefined }])).toBe("F({ type = \"R\", target = 0, against = false })");
	});

	test("writes a number key or any other key that isn't a name in brackets", () => {
		expect(luaCall("F", [{ 0: "A", 1: false, "a b": 2 }])).toBe("F({ [0] = \"A\", [1] = false, [\"a b\"] = 2 })");
	});

	test("writes an empty record as an empty table", () => {
		expect(luaCall("F", [{}])).toBe("F({})");
	});
});
