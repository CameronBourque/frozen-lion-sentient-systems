// The executable's name for its system: docs/design/distribution.md

import path from "node:path";

const extension = process.platform === "win32" ? ".exe" : "";

export const executable = path.resolve(import.meta.dirname, "..", "dist", `sentient-systems-bridge-${process.platform}-${process.arch}${extension}`);
