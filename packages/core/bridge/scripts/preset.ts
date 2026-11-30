// Sets up and starts a game from a test preset in presets/, from the main menu
// or the copyright screen. Run it with `npm run preset -- smoke`. Exits with
// code 1 if the preset can't be read or the game doesn't start.

import fs from "node:fs";
import path from "node:path";
import { Logger } from "../src/log.js";
import { connectToGame, setUpGame } from "../src/preset/setup.js";
import { startPreset } from "../src/preset/start.js";
import { acceptTermsScreens } from "../src/preset/terms.js";
import { parsePreset } from "../src/presets.js";
import { TunerClient } from "../src/tuner/client.js";

const PRESETS = path.join(import.meta.dirname, "..", "presets");
const NAME = /^[\w-]+$/;

// Returns the preset's errors, or an empty list when it set up the game.
async function main(): Promise<string[]> {
	const name = process.argv[2] ?? "";
	const file = path.join(PRESETS, `${name}.yaml`);

	if (!NAME.test(name) || !fs.existsSync(file)) {
		const names = fs.readdirSync(PRESETS).map((entry) => path.basename(entry, ".yaml"));

		return [`No preset is named "${name}". The presets are ${names.join(", ")}`];
	}

	const parsed = parsePreset(fs.readFileSync(file, "utf8"));

	if (!parsed.ok) {
		return [`The preset ${file} has errors:`, ...parsed.errors];
	}

	const client = new TunerClient({});
	const logger = new Logger("info");

	const ok = await connectToGame(client, logger)
		&& await acceptTermsScreens(client, logger).then(() => setUpGame(client, logger, parsed.data))
		&& await startPreset(client, logger);

	client.close();

	return ok ? [] : ["The preset didn't start"];
}

const errors = await main();

if (errors.length > 0) {
	console.error(errors.join("\n"));
	process.exitCode = 1;
}
