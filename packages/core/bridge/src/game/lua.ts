// Lua calls: docs/design/core/bridge/game-client.md#lua-text

// null and undefined are nil, and an undefined field is left out.
export type LuaValue = number | boolean | string | null | undefined | LuaValue[] | { [key: string]: LuaValue };

const NAME = /^[A-Za-z_]\w*$/;
const INDEX = /^-?\d+$/;

// The model's own text, escaped as \ddd since Lua 5.1 has no \u escape.
function luaString(text: string): string {
	const escaped = [...text].map((character) => {
		const code = character.charCodeAt(0);

		return code < 32 || code === 127 || character === "\"" || character === "\\" ? `\\${String(code).padStart(3, "0")}` : character;
	});

	return `"${escaped.join("")}"`;
}

// A key that isn't a name, such as a slot from 0, goes in brackets.
function luaKey(key: string): string {
	if (NAME.test(key)) {
		return key;
	}

	return `[${INDEX.test(key) ? key : luaString(key)}]`;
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

	return fields.length === 0 ? "{}" : `{ ${fields.map(([key, field]) => `${luaKey(key)} = ${luaValue(field)}`).join(", ")} }`;
}

export function luaCall(name: string, args: LuaValue[]): string {
	return `${name}(${args.map(luaValue).join(", ")})`;
}
