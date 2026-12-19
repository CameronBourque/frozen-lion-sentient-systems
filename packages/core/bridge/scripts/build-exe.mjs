// The release executable: docs/design/distribution.md

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { executable } from "./executable.mjs";

const bridge = path.resolve(import.meta.dirname, "..");

// The release uploads all of dist/, and --build-sea won't create it.
fs.rmSync(path.join(bridge, "dist"), { recursive: true, force: true });
fs.mkdirSync(path.join(bridge, "dist"));

await build({
	absWorkingDir: bridge,
	entryPoints: ["src/main.ts"],
	bundle: true,
	platform: "node",
	format: "cjs",
	outfile: "build/main.cjs",
	// A CJS bundle has no import.meta, and the Agent SDK needs its url.
	banner: { js: "const importMetaUrl = require(\"node:url\").pathToFileURL(__filename).href;" },
	define: { "import.meta.url": "importMetaUrl" },
});

// Keys are paths from the bridge folder with /, as src/knowledge.ts reads.
const knowledge = fs.readdirSync(path.join(bridge, "knowledge"), { recursive: true, withFileTypes: true })
	.filter((entry) => entry.isFile())
	.map((entry) => path.relative(bridge, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
const config = JSON.parse(fs.readFileSync(path.join(bridge, "sea-config.json"), "utf8"));

config.output = path.relative(bridge, executable).split(path.sep).join("/");
config.assets = Object.fromEntries(knowledge.map((file) => [file, file]));
fs.writeFileSync(path.join(bridge, "build", "sea-config.json"), JSON.stringify(config, null, "\t"));

execFileSync(process.execPath, ["--build-sea", "build/sea-config.json"], { cwd: bridge, stdio: "inherit" });
