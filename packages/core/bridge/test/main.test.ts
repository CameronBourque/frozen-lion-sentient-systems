// Tests for main.ts with --window: the bridge runs as its own process, prints
// the ready line, and exits when the app quits it or closes its stdin.

import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";

// tsx compiles the bridge on start, which takes seconds.
const START_TIMEOUT = 60_000;

let folder: string;
let bridge: ChildProcessWithoutNullStreams | undefined;

beforeEach(() => {
	folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
	fs.writeFileSync(path.join(folder, "sentient-systems.yaml"), "schemaVersion: 1");
});

afterEach(() => {
	bridge?.kill();
	fs.rmSync(folder, { recursive: true, force: true });
});

// Starts the bridge with --window in its own folder, as npm runs it, and
// resolves with the ready line's port and token.
function startBridge(): Promise<{ port: number; token: string }> {
	bridge = spawn(process.execPath, ["--import", "tsx", "src/main.ts", "--window", "--config", path.join(folder, "sentient-systems.yaml")], { cwd: path.join(import.meta.dirname, "..") });

	const started = bridge;

	return new Promise((resolve, reject) => {
		let output = "";

		started.stdout.setEncoding("utf8");
		started.stdout.on("data", (chunk: string) => {
			output += chunk;

			const ready = /^READY (\d+) ([0-9a-f]{32})$/m.exec(output);

			if (ready !== null) {
				resolve({ port: Number(ready[1]), token: ready[2] });
			}
		});
		started.once("exit", (code) => reject(new Error(`The bridge exited with code ${code} before it was ready:\n${output}`)));
	});
}

function exitCode(): Promise<number | null> {
	return new Promise((resolve) => bridge?.once("exit", resolve));
}

test("prints the ready line, serves the status, and exits with code 0 when stdin closes", async () => {
	const { port, token } = await startBridge();
	const response = await fetch(`http://127.0.0.1:${port}/status`, { headers: { authorization: `Bearer ${token}` } });

	expect(await response.json()).toMatchObject({ phase: "idle", setup: "none" });

	const exited = exitCode();

	bridge?.stdin.end();

	expect(await exited).toBe(0);
}, START_TIMEOUT);

test("exits with code 0 on a quit line", async () => {
	await startBridge();

	const exited = exitCode();

	bridge?.stdin.write("quit\n");

	expect(await exited).toBe(0);
}, START_TIMEOUT);
