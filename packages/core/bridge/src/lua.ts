// Writes a call into the core mod's Lua, with each argument written as a Lua
// value, so every call quotes its text the same way.

// A value that luaCall writes as Lua. null and undefined are nil, and a record
// field left undefined is left out.
export type LuaValue = number | boolean | string | null | undefined | LuaValue[] | { [key: string]: LuaValue };

// Returns the text as a Lua string literal. Text can be the model's own, so
// each quote, backslash, and control character is escaped, as \ddd, because
// Lua 5.1 has no \u escape. A table that luaCall can't write, with keys from
// 0, quotes its text with it.
export function luaString(text: string): string {
	const escaped = [...text].map((character) => {
		const code = character.charCodeAt(0);

		return code < 32 || code === 127 || character === "\"" || character === "\\" ? `\\${String(code).padStart(3, "0")}` : character;
	});

	return `"${escaped.join("")}"`;
}

function luaValue(value: LuaValue): string {
	if (value === null || value === undefined) {
		return "nil";
	}

	if (typeof value === "string") {
		return luaString(value);
	}

	if (typeof value !== "object") {
		return String(value);
	}

	if (Array.isArray(value)) {
		return `{${value.map(luaValue).join(", ")}}`;
	}

	const fields = Object.entries(value).filter(([, field]) => field !== undefined);

	return `{ ${fields.map(([key, field]) => `${key} = ${luaValue(field)}`).join(", ")} }`;
}

export function luaCall(name: string, ...args: LuaValue[]): string {
	return `${name}(${args.map(luaValue).join(", ")})`;
}
