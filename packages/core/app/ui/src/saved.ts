// Saved choices: docs/design/core/bridge-window/page/sidebar.md

export interface SavedChoice<T extends string> {
	value: T;
	save(value: T): void;
}

// The first value is the default, for anything the page can't read.
export function savedChoice<T extends string>(key: string, values: readonly [T, ...T[]], storage?: Storage): SavedChoice<T> {
	let saved: string | null = null;

	try {
		saved = (storage ?? localStorage).getItem(key);
	} catch (error) {
		console.warn(`Can't read the saved ${key}, so the page uses its default: ${(error as Error).message}`);
	}

	return {
		value: values.find((value) => value === saved) ?? values[0],
		save: (value) => {
			try {
				(storage ?? localStorage).setItem(key, value);
			} catch (error) {
				console.warn(`Can't save the ${key}, so the next launch uses its default: ${(error as Error).message}`);
			}
		},
	};
}
