// The choices that the page keeps in localStorage between launches, such as
// whether the sidebar is hidden. A value the page can't read gives the default.
// docs/design/core/bridge-window/page/sidebar.md has the design.

// value is the saved choice when the page started.
export interface SavedChoice<T extends string> {
	value: T;
	save(value: T): void;
}

// values lists what the choice may hold, and the first is the default. A value
// that is missing, from an older page, or behind a storage error gives the
// default, and a save that fails keeps the choice until the page closes.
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
