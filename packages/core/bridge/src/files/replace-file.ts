// Safe writes: docs/design/core/bridge/files.md

import fs from "node:fs";
import path from "node:path";

// A failed rename, as over a file Windows holds open, removes the temp file.
export function replaceFile(file: string, text: string, mode?: number): void {
	const temporary = `${file}.tmp`;

	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(temporary, text, { mode });

	try {
		fs.renameSync(temporary, file);
	} catch (error) {
		fs.rmSync(temporary, { force: true });
		throw error;
	}
}
