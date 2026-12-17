// Settings store: docs/design/core/bridge/settings.md#settings-store

import fs from "node:fs";
import { type Config, checkConfig, withValues } from "./config.js";
import { replaceFile } from "./files/replace-file.js";

export type SettingKey = Exclude<keyof Config, "schemaVersion">;

type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

export type SettingChange<K extends SettingKey> = DeepPartial<Config[K]>;

export type SetResult =
	| { ok: true }
	| { ok: false; errors: string[] };

export type SaveResult =
	| { ok: true; warning: string | undefined }
	| { ok: false; errors: string[] };

export interface Settings {
	config: Config;
	set: <K extends SettingKey>(key: K, change: SettingChange<K>) => SetResult;
	save: <K extends SettingKey>(key: K, change: SettingChange<K>) => SaveResult;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function definedEntries(change: Record<string, unknown>): [string, unknown][] {
	return Object.entries(change).filter(([, value]) => value !== undefined);
}

function merged(base: unknown, change: unknown): unknown {
	if (!isPlainObject(base) || !isPlainObject(change)) {
		return change;
	}

	return { ...base, ...Object.fromEntries(definedEntries(change).map(([key, value]) => [key, merged(base[key], value)])) };
}

function changedPaths(change: unknown, at: string[]): string[][] {
	return isPlainObject(change) ? definedEntries(change).flatMap(([key, value]) => changedPaths(value, [...at, key])) : [at];
}

function valueAt(value: unknown, path: string[]): unknown {
	return path.reduce((at, key) => (isPlainObject(at) ? at[key] : undefined), value);
}

export function editConfig(file: string, edit: (text: string) => string): string | undefined {
	try {
		replaceFile(file, edit(fs.readFileSync(file, "utf8")));

		return undefined;
	} catch (error) {
		return (error as Error).message;
	}
}

// Edits config in place, so every holder of it reads the new value.
export function settingsStore(config: Config, file: string): Settings {
	const set = <K extends SettingKey>(key: K, change: SettingChange<K>): SetResult => {
		const checked = checkConfig({ ...config, [key]: merged(config[key], change) });

		if (!checked.ok) {
			return checked;
		}

		config[key] = checked.config[key];

		return { ok: true };
	};

	const save = <K extends SettingKey>(key: K, change: SettingChange<K>): SaveResult => {
		const result = set(key, change);

		if (!result.ok) {
			return result;
		}

		const values = changedPaths(change, [key]).map((path): [string[], unknown] => [path, valueAt(config, path)]);
		const error = editConfig(file, (text) => withValues(text, values));

		return { ok: true, warning: error === undefined ? undefined : `Couldn't save ${key} to ${file}, so it holds for this session only: ${error}` };
	};

	return { config, set, save };
}
