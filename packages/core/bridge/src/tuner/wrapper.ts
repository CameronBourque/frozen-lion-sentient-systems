// Marker wrapper: docs/findings/tuner/commands.md

export type Ending =
	| { kind: "ok" }
	| { kind: "error"; message: string }
	// ContextPtr:GetID() named another state, so the state list is stale.
	| { kind: "state"; actual: string };

export type Marker =
	| { kind: "begin"; id: number }
	| { kind: "end"; id: number; ending: Ending };

// The copyright screen's ID comes from StartupScreen.xml's LuaContext.
const CONTEXT_IDS: Record<string, string> = {
	IntroScreen: "Intro",
};

// One expression, so it runs inside _cmdr = {...} and as a plain chunk.
export function wrap(id: number, stateName: string, lua: string): string {
	return [
		"(function()",
		`print("@@ss:begin:${id}")`,
		// JSON escapes quotes and backslashes the way Lua does.
		`if ContextPtr and ContextPtr:GetID() ~= ${JSON.stringify(CONTEXT_IDS[stateName] ?? stateName)} then print("@@ss:end:${id}:state:" .. ContextPtr:GetID()) return end`,
		"local ok, err = pcall(function()",
		lua,
		"end)",
		`print("@@ss:end:${id}:" .. (ok and "ok" or "error:" .. tostring(err)))`,
		"end)()",
	].join("\n");
}

// Main State prints have no prefix; other @@ss: lines are plain prints.
const prefix = "(?:[^:\\n]+: )?";
const id = "(\\d+)";
// An error message can span lines.
const ending = "(?:(ok)|error:([\\s\\S]*)|state:(.*))";
const beginPattern = new RegExp(`^${prefix}@@ss:begin:${id}$`);
const endPattern = new RegExp(`^${prefix}@@ss:end:${id}:${ending}$`);

export function parseMarker(text: string): Marker | undefined {
	const begin = beginPattern.exec(text);

	if (begin) {
		return { kind: "begin", id: Number(begin[1]) };
	}

	const match = endPattern.exec(text);

	if (!match) {
		return undefined;
	}

	const [, id, ok, message, actual] = match;

	if (ok) {
		return { kind: "end", id: Number(id), ending: { kind: "ok" } };
	}

	if (message !== undefined) {
		return { kind: "end", id: Number(id), ending: { kind: "error", message } };
	}

	return { kind: "end", id: Number(id), ending: { kind: "state", actual } };
}
