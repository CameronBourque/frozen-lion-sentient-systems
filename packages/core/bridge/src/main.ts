// Starts the bridge: reads the config, connects to the tuner, logs each core
// mod event to a file per game, and plays each agent's turn on its signal.
// Without a terminal, only --end-turn-only launches.

import fs from "node:fs";
import path from "node:path";
import { inspect } from "node:util";
import { getAsset, getAssetKeys, isSea } from "node:sea";
import { KEY_VARIABLES } from "./config.js";
import { onConnect } from "./connect.js";
import { consoleOutput } from "./console-output.js";
import { interrupt, printLines, readConsoleKeys, showStatus } from "./control/console/console.js";
import { openFullScreen, processScreenOutput } from "./control/console/full-screen.js";
import { askMainMenu } from "./control/console/main-menu.js";
import { askConnectionHelp } from "./control/console/mcp-screen.js";
import { createPane } from "./control/console/pane.js";
import { frontEnd } from "./control/front-end.js";
import { launch } from "./control/launch.js";
import { type ControlHttp, startControlHttp } from "./control/window/http.js";
import { readAppInput } from "./control/window/stdin.js";
import { createControl } from "./control/runs.js";
import { createFeed } from "./control/feed.js";
import { pickSetup, pickerIo } from "./control/console/pick-setup.js";
import { firstMcpChoice } from "./control/mcp-choice.js";
import { applySavedSetup } from "./control/setup-at-launch.js";
import { type LineHandlers, readLine } from "./events.js";
import { onLoadEvent } from "./game-load.js";
import { KNOWLEDGE_FOLDER, knowledgeFromAssets, knowledgeFromFolder } from "./knowledge.js";
import { startConfig } from "./load-config.js";
import { logFilePath, Logger } from "./log.js";
import { memoryFolder } from "./memory/store.js";
import { closeKeys, processLineDrawing, processTerminal, terminalAsk, terminalAskText } from "./model/menu.js";
import { cachedFacts, factsCachePath } from "./model/model-facts.js";
import { providers } from "./model/providers/index.js";
import { TunerClient } from "./tuner/client.js";

// The console lines, held while a menu asks.
const output = consoleOutput();
// The log lines the console shows, from the first one, which the line console
// prints as they come, until the full screen takes them.
const pane = createPane();
const stopPrinting = printLines(pane, output.print);

// The default level until the config file sets one. Lines before then go to the
// console only, because the log folder is next to the config file.
const logger = new Logger(undefined, undefined, { print: pane.add });
// The bridge window's feed holds the records from the launch until a game
// loads.
const feed = createFeed(logger);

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
// Undefined until the control API starts, and without --window.
let controlHttp: ControlHttp | undefined;
// The log file's path once the exit closes it, for the full screen's last
// lines.
let closedLogPath: string | undefined;

const chosenFront = frontEnd({ input: process.stdin.isTTY === true, output: process.stdout.isTTY === true }, started);

if (!chosenFront.ok) {
	logger.error("no_terminal", chosenFront.error);
	logger.closeFile();
	process.exit(1);
}

const { front } = chosenFront;
const offered = providers(path.dirname(started.path), logger, started.config.keepPlanSignIn === true);
const facts = () => cachedFacts(factsCachePath(started.path));

const control = createControl({
	started,
	connection: front.connection,
	client,
	logger,
	knowledge,
	memory,
	providers: offered,
	facts,
	now: () => new Date(),
	exit: async () => {
		client.close();
		// Closes the control API first, so no request is cut off mid-reply. The
		// control layer has closed the MCP server.
		await controlHttp?.close();
		closedLogPath = logger.filePath;
		logger.closeFile();
		process.exit(0);
	},
	exitAfterStop: front.exitAfterStop,
});

// It may cut off a Lua command, so a script can tell it from a clean exit.
const exitAtOnce = (): void => process.exit(1);

const opened = front.screen === "full" ? openFullScreen(pane, control, processScreenOutput()) : undefined;
const screen = opened?.ok === true ? opened.screen : undefined;

// The full screen draws the pane's lines from here on, the ones before too.
// A terminal too small for it keeps the line console, which prints why.
if (screen !== undefined) {
	stopPrinting();
} else if (opened?.ok === false) {
	logger.info("line_console", `The terminal is too small for the full-screen console, so the console prints lines. Start the bridge in a terminal at least ${opened.needed} rows tall to use it`, { needed: opened.needed });
}

// A Ctrl+C while no key reader listens, such as during a start's resync,
// still stops the bridge.
const terminal = processTerminal(screen?.drawing ?? processLineDrawing(output), () => interrupt({ control, exitAtOnce }));

// Raw mode stays on while the console reads keys, and the full screen stays
// until it is left, so the terminal gets both back on each exit.
process.on("exit", () => {
	closeKeys(terminal);

	const logPath = logger.filePath ?? closedLogPath;

	screen?.close(logPath === undefined ? [] : [`Log file: ${logPath}`]);
});

// Node prints an uncaught error before the exit event, so the full screen is
// left first, or the error would print on it and leave with it.
if (screen !== undefined) {
	process.on("uncaughtException", (error) => {
		screen.leave();
		fs.writeSync(process.stderr.fd, `${inspect(error)}\n`);
		process.exit(1);
	});
}

// Each load starts a new log file before its line is logged, and the control
// layer acts after, so the log names the line before what it caused.
const lineHandlers: LineHandlers = {
	chooseLogFile: (event) => onLoadEvent(event, { client, logger, feed, newLogFile: () => logFilePath(started.path, new Date()) }),
	onEvent: control.onEvent,
};

client.on("connected", () => {
	logger.info("connected", "Connected to the game's tuner");
	// onConnect warns about its own failures, so nothing waits on it.
	void onConnect(client, logger, lineHandlers);
});
client.on("disconnected", () => logger.info("disconnected", "Disconnected from the game's tuner"));
client.on("output", (line) => readLine(line, logger, lineHandlers));

// Raw mode turns Ctrl+C into a key while the console reads keys, and the
// signal comes the rest of the time.
process.on("SIGINT", () => interrupt({ control, exitAtOnce }));

// Once the front end is attached, both apply the saved setup when the built-in
// agent is chosen. --end-turn-only plays no model, so it applies none.
const applySaved = (): Promise<void> => started.endTurnOnly ? Promise.resolve() : applySavedSetup(control, started.config, logger);

// Connects to the game, and serves the control API when asked to. The control
// layer serves MCP while the connection is MCP.
const connect = (): void => {
	logger.info("started", "Sentient Systems bridge. Waiting for the game's tuner. Press Ctrl+C to stop.");
	client.connect();

	if (started.window) {
		// No bridge outlives its app, even one that crashed.
		readAppInput(process.stdin, control, logger);
		void startControlHttp(control, logger, feed).then((http) => {
			if (http === undefined) {
				void control.quit("The control API couldn't start");

				return;
			}

			controlHttp = http;
			control.ready();
			void applySaved();

			// The app reads this line, so it goes to stdout as it is.
			process.stdout.write(`${http.ready}\n`);
		});
	}
};

// The line console's status lines show only while the console reads keys. The
// full screen draws them on each change, and shows the log lines again once
// the keys are read.
const readKeys = (): void => {
	const show = screen === undefined ? showStatus(control, output.print).show : screen.showLog;
	const focusKeys = screen === undefined ? () => undefined : screen.showLog;
	const keysAsk = terminalAsk(terminal);
	const keysAskText = terminalAskText(terminal);
	const picker = pickerIo({ ask: keysAsk, askText: keysAskText }, control, offered, logger);
	const mainMenu = { control, config: started.config, ask: keysAsk, warn: (text: string) => logger.warn("connection_warning", text) };

	const pickConsoleSetup = (options: Parameters<typeof pickSetup>[3]) => pickSetup(control, started.config, picker, options);

	// The file type and shapes chosen last, kept for the session.
	const mcpChoice = firstMcpChoice();
	const asks = { ask: keysAsk, askText: keysAskText, askMainMenu: () => askMainMenu(mainMenu), askConnectionHelp: () => askConnectionHelp(terminal, control, mcpChoice), pickSetup: pickConsoleSetup };

	void readConsoleKeys({ screen: screen === undefined ? "line" : "full", control, terminal, ...asks, savedSetup: applySaved(), showStatus: show, focusKeys, paneKey: screen?.paneKey, exitAtOnce });
};

// No top-level await, because the executable's bundle is CommonJS.
void launch({ front, control, endTurnOnly: started.endTurnOnly, connect, readKeys });
