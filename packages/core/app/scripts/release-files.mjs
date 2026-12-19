// Release files: docs/design/core/bridge-window/build.md

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { executable } from "../../bridge/scripts/executable.mjs";

const [folder, tag, repository] = process.argv.slice(2);

if (repository === undefined) {
	throw new Error("Usage: node scripts/release-files.mjs <folder> <tag> <owner/repo>");
}

const app = path.resolve(import.meta.dirname, "..");
const { version } = JSON.parse(fs.readFileSync(path.join(app, "package.json"), "utf8"));
const system = `${process.platform}-${process.arch}`;
// Tauri's updater names each system by its own target and arch.
const updaterTargets = { win32: "windows", darwin: "darwin", linux: "linux" };
const updaterArches = { x64: "x86_64", arm64: "aarch64" };
// Each system's bundle, as its tauri.<system>.conf.json builds it.
const installers = { win32: { bundle: "nsis", suffix: "-setup.exe" } };
const installer = installers[process.platform];

if (installer === undefined) {
	throw new Error(`The release builds no installer for ${process.platform} yet.`);
}

const bundle = path.join(app, "src-tauri", "target", "release", "bundle", installer.bundle);
const built = fs.readdirSync(bundle).filter((name) => name.includes(`_${version}_`) && name.endsWith(installer.suffix));

if (built.length !== 1) {
	throw new Error(`Expected one ${version} installer in ${bundle}, but found ${built.length}.`);
}

// GitHub turns the spaces in Tauri's file name into dots.
const installerName = `sentient-systems-setup-${system}${path.extname(built[0])}`;
const signature = fs.readFileSync(path.join(bundle, `${built[0]}.sig`), "utf8");
const manifest = {
	version,
	notes: `https://github.com/${repository}/releases/tag/${tag}`,
	pub_date: new Date().toISOString(),
	platforms: {
		[`${updaterTargets[process.platform]}-${updaterArches[process.arch]}`]: {
			signature,
			url: `https://github.com/${repository}/releases/download/${tag}/${installerName}`,
		},
	},
};

if (fs.existsSync(folder) && fs.readdirSync(folder).length > 0) {
	throw new Error(`${folder} isn't empty, and the release uploads all of it.`);
}

fs.mkdirSync(folder, { recursive: true });
fs.copyFileSync(executable, path.join(folder, path.basename(executable)));
fs.copyFileSync(path.join(bundle, built[0]), path.join(folder, installerName));
fs.writeFileSync(path.join(folder, `${installerName}.sig`), signature);
fs.writeFileSync(path.join(folder, `latest-${system}.json`), `${JSON.stringify(manifest, null, "\t")}\n`);

const files = fs.readdirSync(folder).filter((name) => !name.startsWith("checksums-"));
const sums = files.map((name) => `${crypto.createHash("sha256").update(fs.readFileSync(path.join(folder, name))).digest("hex")}  ${name}`);

fs.writeFileSync(path.join(folder, `checksums-${system}.txt`), `${sums.join("\n")}\n`);
console.log(`Wrote ${files.length + 1} release files to ${folder}`);
