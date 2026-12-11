// Runs the executable that build-exe.mjs built, as a first install and then as
// the bridge window app starts it, so CI fails on an executable that can't
// start. Tests can't catch that, since they run the source with Node.

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";

const bridge = path.resolve(import.meta.dirname, "..");
const executable = path.join(bridge, "dist", "sentient-systems-bridge.exe");
// Outside dist/, since the release uploads every file there, and the bridge
// writes its logs next to the config file.
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-smoke-"));
const config = path.join(folder, "sentient-systems.yaml");
const READY_SECONDS = 60;
const EXIT_SECONDS = 10;

function fail(message) {
	console.error(`Smoke test failed: ${message}`);
	process.exit(1);
}

// A first install has no config file, so the bridge writes the template and
// exits.
const install = spawnSync(executable, ["--config", config], { encoding: "utf8", timeout: READY_SECONDS * 1000 });

process.stdout.write(install.stdout ?? "");
process.stderr.write(install.stderr ?? "");

if (!fs.existsSync(config)) {
	fail(`the first run didn't write ${config}. Its exit code was ${install.status}`);
}

// The app passes --window, reads the READY line, and closes stdin to quit.
const child = spawn(executable, ["--window", "--config", config], { stdio: ["pipe", "pipe", "inherit"] });
const readyTimer = setTimeout(() => {
	child.kill();
	fail(`no READY line in ${READY_SECONDS} seconds`);
}, READY_SECONDS * 1000);
let ready = false;

createInterface({ input: child.stdout }).on("line", (line) => {
	if (/^READY \d+ \S+$/.test(line)) {
		// The line holds the control API's token, so it isn't printed.
		console.log("The bridge printed its READY line");
		ready = true;
		clearTimeout(readyTimer);
		setTimeout(() => {
			child.kill();
			fail(`the bridge didn't exit ${EXIT_SECONDS} seconds after its input closed`);
		}, EXIT_SECONDS * 1000).unref();
		child.stdin.end();
	} else {
		console.log(line);
	}
});

child.on("exit", (code) => {
	if (!ready) {
		fail(`the bridge exited with code ${code} before its READY line`);
	}

	if (code !== 0) {
		fail(`the bridge exited with code ${code} after its input closed`);
	}

	console.log("The bridge quit when its input closed");
	fs.rmSync(folder, { recursive: true, force: true });
	process.exit(0);
});
