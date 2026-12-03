// Replaces a whole file through a temporary file beside it, so a crash during
// the write leaves the old file whole.

import fs from "node:fs";
import path from "node:path";

// Makes the folder if needed. A failed write throws and keeps the old file. A
// failed rename, such as over a file that Windows holds open, also removes the
// temporary file. mode sets the new file's permissions.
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
