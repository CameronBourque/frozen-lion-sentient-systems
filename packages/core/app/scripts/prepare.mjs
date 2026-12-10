// Puts the page where tauri.conf.json's frontendDist reads it. Tauri runs it
// before each dev run and build. docs/design/core/bridge-window/README.md has
// the build.

import fs from "node:fs";
import path from "node:path";

const ui = path.resolve(import.meta.dirname, "..", "ui");

fs.rmSync(path.join(ui, "dist"), { recursive: true, force: true });
fs.mkdirSync(path.join(ui, "dist"));
fs.copyFileSync(path.join(ui, "index.html"), path.join(ui, "dist", "index.html"));
