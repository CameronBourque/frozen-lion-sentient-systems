// Starts the bridge: reads the config, asks for the model, connects to the
// tuner, logs each core mod event to a file per game, and plays each agent's
// turn on its signal. --mcp serves the MCP tools, and --window waits for runs.

import path from "node:path";
import { getAsset, getAssetKeys, isSea } from "node:sea";
import { KEY_VARIABLES } from "./config.js";
import { onConnect } from "./connect.js";
import { consoleOutput } from "./console-output.js";
import { interrupt, readConsoleKeys, showStatus } from "./control/console/console.js";
import { frontEnd } from "./control/front-end.js";
import { type ControlHttp, startControlHttp } from "./control/window/http.js";
import { readAppInput } from "./control/window/stdin.js";
import { createControl } from "./control/runs.js";
import { pickSetup, pickerIo } from "./control/console/pick-setup.js";
import { setUpAtLaunch } from "./control/setup-at-launch.js";
import { type CoreEvent, readLine } from "./events.js";
import { onLoadEvent } from "./game-load.js";
import { KNOWLEDGE_FOLDER, knowledgeFromAssets, knowledgeFromFolder } from "./knowledge.js";
import { startConfig } from "./load-config.js";
import { logFilePath, Logger } from "./log.js";
import { type McpHttp, startMcpHttp } from "./mcp/http.js";
import { localPlayer } from "./mcp/player.js";
import { memoryFolder } from "./memory/store.js";
import { closeKeys, processTerminal, terminalAsk, terminalAskText } from "./model/menu.js";
import { cachedFacts, factsCachePath } from "./model/model-facts.js";
import { providers } from "./model/providers/index.js";
import { TunerClient } from "./tuner/client.js";

// The console lines, held while a menu asks.
const output = consoleOutput();
// The default level until the config file sets one. Lines before then go to the
// console only, because the log folder is next to the config file.
const logger = new Logger(undefined, undefined, output);

// Start by loading the configuration.
const started = startConfig({ args: process.argv.slice(2), cwd: process.cwd(), execPath: process.execPath, isExecutable: isSea(), env: process.env });

if (!started.ok) {
	logger.error("config_failed", started.error);
	process.exit(1);
}

logger.level = started.config.logLevel;
// The first file holds the startup lines and the first game.
logger.openFile(logFilePath(started.path, new Date()));
logger.info("config_loaded", `Read the config file ${started.path}`, { path: started.path });
started.warnings.forEach((warning) => logger.warn("config_warning", warning));
started.environmentKeys.forEach((provider) => logger.info("environment_key", `Using the ${provider} API key from ${KEY_VARIABLES[provider]}`, { provider }));

// The executable carries the knowledge files. In development, npm runs the
// bridge in its own folder, as startConfig also assumes.
const knowledge = isSea() ? knowledgeFromAssets(getAssetKeys(), (key) => getAsset(key, "utf8")) : knowledgeFromFolder(path.join(process.cwd(), KNOWLEDGE_FOLDER));

logger.info("knowledge_loaded", `Read ${knowledge.size} knowledge files`, { count: knowledge.size });

const client = new TunerClient();
const memory = (playerID: number): string => memoryFolder(started.path, playerID);
// Undefined until the MCP server starts, and without --mcp.
let mcp: McpHttp | undefined;
// Undefined until the control API starts, and without --window.
let controlHttp: ControlHttp | undefined;

// A Ctrl+C while no key reader listens, such as during a start's resync,
// still stops the bridge. control and exitAtOnce are set before any key is
// read.
const terminal = processTerminal(output, () => interrupt({ control, exitAtOnce }));

// Raw mode stays on while the console reads keys, so the terminal gets it
// back on each exit.
process.on("exit", () => closeKeys(terminal));
const front = frontEnd(process.stdin.isTTY === true, started);
const ask = front.asks ? terminalAsk(terminal) : undefined;
const offered = providers(path.dirname(started.path), logger);
const facts = () => cachedFacts(factsCachePath(started.path));

const control = createControl({
	started,
	client,
	logger,
	knowledge,
	memory,
	providers: offered,
	facts,
	now: () => new Date(),
	exit: async () => {
		client.close();
		// Closes the servers first, so no request is cut off mid-reply.
		await mcp?.close();
		await controlHttp?.close();
		logger.closeFile();
		process.exit(0);
	},
	exitAfterStop: front.exitAfterStop,
});

// It may cut off a Lua command, so a script can tell it from a clean exit.
const exitAtOnce = (): void => process.exit(1);

const onEvent = (event: CoreEvent): void => {
	onLoadEvent(event, client, logger, () => logFilePath(started.path, new Date()));
	control.onEvent(event);
};

client.on("connected", () => {
	logger.info("connected", "Connected to the game's tuner");
	// onConnect warns about its own failures, so nothing waits on it.
	void onConnect(client, logger, onEvent);
});
client.on("disconnected", () => logger.info("disconnected", "Disconnected from the game's tuner"));
// Each load starts a new log file.
client.on("output", (line) => readLine(line, logger, onEvent));

// Raw mode turns Ctrl+C into a key while the console reads keys, and the
// signal comes the rest of the time.
process.on("SIGINT", () => interrupt({ control, exitAtOnce }));

// Connects to the game, and reads keys or serves MCP when asked to.
const launch = (): void => {
	logger.info("started", "Sentient Systems bridge. Waiting for the game's tuner. Press Ctrl+C to stop.");
	client.connect();

	// The status lines show only while the console reads keys, so none print
	// above the picker.
	if (front.keys) {
		const view = showStatus(control, output.print);

		const keysAsk = terminalAsk(terminal);
		const picker = pickerIo(keysAsk, offered, facts, logger);

		void readConsoleKeys({ control, terminal, ask: keysAsk, askText: terminalAskText(terminal), pickSetup: (options) => pickSetup(control, started.config, picker, options), showStatus: view.show, exitAtOnce });
	}

	if (started.mcp) {
		void startMcpHttp(started.config.mcpPort, { client, player: localPlayer(client), memory, logger }).then((http) => {
			mcp = http;
		});
	}

	if (started.window) {
		// No bridge outlives its app, even one that crashed.
		readAppInput(process.stdin, control, logger);
		void startControlHttp(control, logger).then((http) => {
			if (http === undefined) {
				void control.quit("The control API couldn't start");

				return;
			}

			controlHttp = http;
			control.ready();
			// The app reads this line, so it goes to stdout as it is.
			process.stdout.write(`${http.ready}\n`);
		});
	}
};

// The bridge sets up before it connects, and the console is attached before
// its picker asks, since a setup applies only once a front end is. The window
// sets up and starts each run, so the bridge only connects, and the window is
// attached once the control API listens. No top-level await, because the
// executable's bundle is CommonJS.
if (front.startAtLaunch) {
	control.ready();
	void setUpAtLaunch({ control, started, ask, providers: offered, facts, logger }).then((go) => {
		if (!go) {
			void control.quit("The picker was closed");

			return;
		}

		launch();
		void control.start();
	});
} else {
	launch();
}
