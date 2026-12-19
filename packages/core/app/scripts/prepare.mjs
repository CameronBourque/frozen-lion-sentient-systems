// App build: docs/design/core/bridge-window/README.md

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { executable } from "../../bridge/scripts/executable.mjs";

const app = path.resolve(import.meta.dirname, "..");
const bridge = path.resolve(app, "..", "bridge");
const ui = path.join(app, "ui");
const dist = path.join(ui, "dist");
const binaries = path.join(app, "src-tauri", "binaries");

// The page builds first, so its errors stop the build early.
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);

fs.copyFileSync(path.join(ui, "index.html"), path.join(dist, "index.html"));

// The page bundles no package, which lint can't check.
const { metafile } = await build({
	absWorkingDir: ui,
	entryPoints: [{ in: "src/main.ts", out: "main" }, { in: "styles/index.css", out: "style" }],
	bundle: true,
	platform: "browser",
	format: "esm",
	target: "es2024",
	outdir: "dist",
	metafile: true,
});
const packages = new Set(Object.keys(metafile.inputs).flatMap((input) => {
	const [, after] = input.split(/.*node_modules\//);

	return after === undefined ? [] : [after.split("/").slice(0, after.startsWith("@") ? 2 : 1).join("/")];
}));

if (packages.size > 0) {
	throw new Error(`The page bundles no package, but it bundled ${[...packages].join(", ")}.`);
}

execFileSync(process.execPath, [path.join(bridge, "scripts", "build-exe.mjs")], { stdio: "inherit" });

// Tauri finds a sidecar by its name and the host's target triple.
const triple = execFileSync("rustc", ["--print", "host-tuple"], { cwd: path.join(app, "src-tauri"), encoding: "utf8" }).trim();
const sidecar = `sentient-systems-bridge-${triple}${path.extname(executable)}`;

fs.mkdirSync(binaries, { recursive: true });
fs.copyFileSync(executable, path.join(binaries, sidecar));
