// Documents folder: packages/core/mod/README.md

import path from "node:path";

export const REGISTRY_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders";
export const REGISTRY_VALUE = "Personal";

// Matches the value's row in `reg query` output.
const valueRow = new RegExp(`^\\s*${REGISTRY_VALUE}\\s+REG_(?:EXPAND_)?SZ\\s+(.+?)\\s*$`, "m");

// Returns the value's data, or null when the output has no such row.
export function parseRegQuery(output) {
	return output.match(valueRow)?.[1] ?? null;
}

// Windows names ignore case, and a plain object's keys don't.
export function expandVariables(value, env) {
	const names = new Map(Object.keys(env).map((name) => [name.toUpperCase(), name]));

	return value.replace(/%([^%]+)%/g, (match, name) => {
		const key = names.get(name.toUpperCase());

		return key === undefined ? match : env[key];
	});
}

export function findDocuments({ readRegistry, env, homedir }) {
	const fallback = path.join(homedir, "Documents");
	let output;

	try {
		output = readRegistry();
	} catch (error) {
		return { documents: fallback, warnings: [`Couldn't read the registry (${error.message}). Using ${fallback}.`] };
	}

	const value = parseRegQuery(output);

	if (value === null) return { documents: fallback, warnings: [`The registry has no ${REGISTRY_VALUE} value. Using ${fallback}.`] };

	return { documents: expandVariables(value, env), warnings: [] };
}
