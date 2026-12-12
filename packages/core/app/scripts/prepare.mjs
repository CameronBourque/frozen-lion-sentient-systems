// Builds the page into ui/dist/ and the bridge into the sidecar, where
// tauri.conf.json reads them. Tauri runs it before each dev run and build.
// docs/design/core/bridge-window/README.md has the build.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const app = path.resolve(import.meta.dirname, "..");
const bridge = path.resolve(app, "..", "bridge");
const ui = path.join(app, "ui");
const dist = path.join(ui, "dist");
const binaries = path.join(app, "src-tauri", "binaries");

// The page builds first, so an error in it stops the build before the bridge's.
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);

fs.copyFileSync(path.join(ui, "index.html"), path.join(dist, "index.html"));

// The script and the styles each bundle into one file, so the page loads two.
// The browser platform refuses Node's modules. The page bundles no package,
// so a bridge module that brings in yaml or zod fails here, where lint can't
// see it.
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

// Tauri finds a sidecar by its name and the host's target triple, which the
// pinned Rust in src-tauri reports.
const triple = execFileSync("rustc", ["--print", "host-tuple"], { cwd: path.join(app, "src-tauri"), encoding: "utf8" }).trim();
const executable = path.join(bridge, "dist", "sentient-systems-bridge.exe");
const { name, ext } = path.parse(executable);

fs.mkdirSync(binaries, { recursive: true });
fs.copyFileSync(executable, path.join(binaries, `${name}-${triple}${ext}`));
