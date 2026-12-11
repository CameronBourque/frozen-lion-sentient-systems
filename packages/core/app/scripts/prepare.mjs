// Builds the bridge into the sidecar that tauri.conf.json's externalBin names,
// and puts the page where its frontendDist reads it. Tauri runs it before each
// dev run and build. docs/design/core/bridge-window/README.md has the build.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const app = path.resolve(import.meta.dirname, "..");
const bridge = path.resolve(app, "..", "bridge");
const ui = path.join(app, "ui");
const binaries = path.join(app, "src-tauri", "binaries");

execFileSync(process.execPath, [path.join(bridge, "scripts", "build-exe.mjs")], { stdio: "inherit" });

// Tauri finds a sidecar by its name and the host's target triple, which the
// pinned Rust in src-tauri reports.
const triple = execFileSync("rustc", ["--print", "host-tuple"], { cwd: path.join(app, "src-tauri"), encoding: "utf8" }).trim();
const executable = path.join(bridge, "dist", "sentient-systems-bridge.exe");
const { name, ext } = path.parse(executable);

fs.mkdirSync(binaries, { recursive: true });
fs.copyFileSync(executable, path.join(binaries, `${name}-${triple}${ext}`));

fs.rmSync(path.join(ui, "dist"), { recursive: true, force: true });
fs.mkdirSync(path.join(ui, "dist"));
fs.copyFileSync(path.join(ui, "index.html"), path.join(ui, "dist", "index.html"));
