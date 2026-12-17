// Sends one prompt with one fake tool to the chosen model, and prints the tool
// call, its tokens, and its cost. Run it with `npm run ask`, with no game.
// Exits with code 1 if the model can't be called or calls no tool.

import path from "node:path";
import { isSea } from "node:sea";
import { consoleOutput } from "../src/console-output.js";
import { modelLists } from "../src/control/model-lists.js";
import { keepPlanSignIn, signInToPlan } from "../src/control/sign-in.js";
import { saveModel, startConfig } from "../src/load-config.js";
import { Logger } from "../src/log.js";
import { type ModelRequest, callModel } from "../src/model/client.js";
import { closeKeys, processLineDrawing, processTerminal, terminalAsk, terminalAskText } from "../src/model/menu.js";
import { cachedFacts, factsCachePath } from "../src/model/model-facts.js";
import { type PickResult, type PickerIo, pickModel, savedModelWarning } from "../src/model/picker.js";
import { providers } from "../src/model/providers/index.js";
import { resolveChoice } from "../src/model/setup.js";
import { modelTarget } from "../src/model/target.js";
import { logModelCall } from "../src/model/usage.js";

// A question that only a tool call answers well, so a model that writes text
// instead shows that tools don't reach it.
const REQUEST: ModelRequest = {
	system: "You are checking a connection to a game. Answer only by calling the tool.",
	messages: [{ role: "user", content: "Name one civilization from Civilization VI, and report it with the tool." }],
	tools: [{
		name: "report_civilization",
		description: "Reports the name of one civilization.",
		inputSchema: {
			type: "object",
			properties: { name: { type: "string", description: "The civilization's name." } },
			required: ["name"],
		},
	}],
};

// The console lines, held while the picker asks.
const output = consoleOutput();
const logger = new Logger(undefined, undefined, output);

async function main(): Promise<void> {
	const started = startConfig({ args: process.argv.slice(2), cwd: process.cwd(), execPath: process.execPath, isExecutable: isSea(), env: process.env });

	if (!started.ok) {
		logger.error("config_failed", started.error);
		process.exitCode = 1;

		return;
	}

	const { config } = started;
	// A Ctrl+C after the picker, while no menu reads keys, exits.
	const terminal = processTerminal(processLineDrawing(output), () => process.exit(130));
	const ask = process.stdin.isTTY ? terminalAsk(terminal) : undefined;
	const askText = terminalAskText(terminal);

	logger.level = config.logLevel;
	started.warnings.forEach((warning) => logger.warn("config_warning", warning));

	const offered = providers(path.dirname(started.path), logger, config.keepPlanSignIn === true);
	// The pick and the check share one read of the list.
	const lists = modelLists({ config, providers: offered, facts: () => cachedFacts(factsCachePath(started.path)), logger, now: () => new Date() });
	const { mode, provider, id, effort } = config.model;
	// Without a terminal, the saved model plays in its own run mode.
	const saved: PickResult = { result: "kept", choice: { mode, provider, id, effort } };
	// The script has no control layer, so it keeps and signs in to a plan
	// directly.
	const planContext = { config, path: started.path, providers: offered, logger };
	const signIn: PickerIo["signIn"] = (provider) => signInToPlan(planContext, provider);
	const setKeepSignIn: PickerIo["setKeepSignIn"] = (keep) => keepPlanSignIn(planContext, keep);

	// The script saves nothing, so a typed key holds for this run only.
	const setApiKey: PickerIo["setApiKey"] = (provider, key) => {
		if (key.trim() === "") {
			return { ok: false, errors: [`The API key for ${provider} is empty`] };
		}

		config.providers = { ...config.providers, [provider]: { ...config.providers[provider], apiKey: key.trim() } };
		lists.forget();

		return { ok: true };
	};

	const chosen = ask === undefined ? saved : await pickModel(config, { ask, askText, setApiKey, providers: offered, listModels: lists.read, signIn, setKeepSignIn, warn: (text) => logger.warn("model_warning", text), debug: (event, text) => logger.debug(event, text) });

	// The picker is the script's only question, so the process can exit once
	// it ends.
	closeKeys(terminal);

	if (chosen.result === "cancelled" || chosen.result === "interrupted") {
		return;
	}

	const warning = ask === undefined ? savedModelWarning(config, started.path, offered) : undefined;
	const resolved = warning === undefined ? await resolveChoice(config, offered, lists.read, chosen.choice) : { ok: false as const, errors: [warning], warnings: [] };

	resolved.warnings.forEach((text) => logger.warn("model_warning", text));

	if (!resolved.ok) {
		logger.error("model_failed", resolved.errors.join(". "));
		process.exitCode = 1;

		return;
	}

	const { model } = resolved;
	const saveError = chosen.result === "picked" ? saveModel(started.path, model) : undefined;

	if (saveError !== undefined) {
		logger.warn("model_warning", saveError);
	}

	const built = modelTarget({ ...config, model }, model.mode, offered);

	if (!built.ok) {
		logger.error("model_failed", built.error);
		process.exitCode = 1;

		return;
	}

	const result = await callModel(built.target, REQUEST);

	if (!result.ok) {
		logger.warn("model_failed", result.error);
		process.exitCode = 1;

		return;
	}

	logModelCall(logger, model, result.reply.usage);

	for (const call of result.reply.toolCalls) {
		console.log(`${call.name}(${JSON.stringify(call.input)})`);
	}

	if (result.reply.toolCalls.length === 0) {
		console.error(`The model called no tool. It wrote: ${result.reply.text}`);
		process.exitCode = 1;
	}
}

void main();
