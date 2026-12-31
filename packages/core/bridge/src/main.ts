// Bridge start: docs/design/core/bridge/README.md

import fs from "node:fs";
import path from "node:path";
import { inspect } from "node:util";
import { getAsset, getAssetKeys, isSea } from "node:sea";
import { KEY_VARIABLES } from "./config.js";
import { onConnect } from "./connect.js";
import { consoleOutput } from "./console-output.js";
import { interrupt, linePrinter, readConsoleKeys, showStatus } from "./control/console/console.js";
import { openFullScreen, processScreenOutput } from "./control/console/full-screen.js";
import { askMainMenu } from "./control/console/main-menu.js";
import { askConnectionHelp } from "./control/console/mcp-screen.js";
import { createFeedPane } from "./control/console/feed-pane.js";
import { frontEnd } from "./control/front-end.js";
import { launch } from "./control/launch.js";
import { type ControlHttp, startControlHttp } from "./control/window/http.js";
import { readAppInput } from "./control/window/stdin.js";
import { createControl } from "./control/control.js";
import { createFeed } from "./control/feed.js";
import { pickSetup, pickerIo } from "./control/console/pick-setup.js";
import { firstMcpChoice } from "./control/views/mcp-choice.js";
import { applySavedSetup } from "./control/setup-at-launch.js";
import { type LineHandlers, readLine } from "./events.js";
import { onLoadEvent } from "./game-load.js";
import { GameClient } from "./game/client.js";
import { KNOWLEDGE_FOLDER, knowledgeFromAssets, knowledgeFromFolder } from "./knowledge.js";
import { startConfig } from "./load-config.js";
import { logFilePath, Logger } from "./log.js";
import { createLogCleanup } from "./log-cleanup.js";
import { createAgentMemory } from "./memory/agent-memory.js";
import { closeKeys, processLineDrawing, processTerminal, terminalAsk, terminalAskText } from "./model/menu.js";
import { cachedFacts, factsCachePath } from "./model/model-facts.js";
import { providers } from "./model/providers/index.js";

const output = consoleOutput();
// The line console prints each record until the full screen shows the feed.
const printer = linePrinter(output.print);

// Console only until the config loads, as the log folder sits beside it.
const logger = new Logger(undefined, undefined, printer);
// It holds the records from the start, which the full screen shows.
const feed = createFeed(logger);

const started = startConfig({ args: process.argv.slice(2), cwd: process.cwd(), execPath: process.execPath, isExecutable: isSea(), env: process.env }, (text) => logger.warn("setting_warning", text));

if (!started.ok) {
	logger.error("config_failed", started.error);
	process.exit(1);
}

const { settings } = started;

logger.level = settings.config.logLevel;
// The first file holds the startup lines and the first game.
logger.openFile(logFilePath(settings.path, new Date()));
logger.info("config_loaded", `Read the config file ${settings.path}`, { path: settings.path });
started.warnings.forEach((warning) => logger.warn("config_warning", warning));
started.environmentKeys.forEach((provider) => logger.info("environment_key", `Using the ${provider} API key from ${KEY_VARIABLES[provider]}`, { provider }));

// The executable carries the knowledge files; npm runs in its own folder.
const knowledge = isSea() ? knowledgeFromAssets(getAssetKeys(), (key) => getAsset(key, "utf8")) : knowledgeFromFolder(path.join(process.cwd(), KNOWLEDGE_FOLDER));

logger.info("knowledge_loaded", `Read ${knowledge.size} knowledge files`, { count: knowledge.size });

const client = new GameClient();
const memory = createAgentMemory(client, logger, settings.path);
let controlHttp: ControlHttp | undefined;
let closedLogPath: string | undefined;

const chosenFront = frontEnd({ input: process.stdin.isTTY === true, output: process.stdout.isTTY === true }, started);

if (!chosenFront.ok) {
	logger.error("no_terminal", chosenFront.error);
	logger.closeFile();
	process.exit(1);
}

const { front } = chosenFront;
const offered = providers(path.dirname(settings.path), logger, settings.config.keepPlanSignIn === true);
const facts = () => cachedFacts(factsCachePath(settings.path));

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
		// Close the control API first, so no request is cut off mid-reply.
		await controlHttp?.close();
		closedLogPath = logger.filePath;
		logger.closeFile();
		process.exit(0);
	},
	exitAfterStop: front.exitAfterStop,
});

// It may cut off a Lua command, so a script can tell it from a clean exit.
const exitAtOnce = (): void => process.exit(1);

const opened = front.screen === "full" ? openFullScreen(createFeedPane(feed), control, processScreenOutput()) : undefined;
const screen = opened?.ok === true ? opened.screen : undefined;

// A terminal too small for the full screen keeps the line console.
if (screen !== undefined) {
	printer.stop();
} else if (opened?.ok === false) {
	logger.info("line_console", `The terminal is too small for the full-screen console, so the console prints lines. Start the bridge in a terminal at least ${opened.needed} rows tall to use it`, { needed: opened.needed });
}

// A Ctrl+C with no key reader, as in a resync, still stops the bridge.
const terminal = processTerminal(screen?.drawing ?? processLineDrawing(output), () => interrupt({ control, exitAtOnce }));

// Give the terminal back raw mode and the normal screen on each exit.
process.on("exit", () => {
	closeKeys(terminal);

	const logPath = logger.filePath ?? closedLogPath;

	screen?.close(logPath === undefined ? [] : [`Log file: ${logPath}`]);
});

// Leave the full screen first, or an uncaught error prints on it.
if (screen !== undefined) {
	process.on("uncaughtException", (error) => {
		screen.leave();
		fs.writeSync(process.stderr.fd, `${inspect(error)}\n`);
		process.exit(1);
	});
}

const logCleanup = createLogCleanup(logger);

// A load's line goes in the new file, before what the control layer does.
const lineHandlers: LineHandlers = {
	chooseLogFile: (event) => onLoadEvent(event, { client, logger, feed, newLogFile: () => logFilePath(settings.path, new Date()) }),
	onEvent: (event) => {
		// First, so a turn that the event starts waits for the restore.
		void memory.onEvent(event);
		control.onEvent(event);
		logCleanup.onEvent(event);
	},
};

client.on("connected", () => {
	logger.info("connected", "Connected to the game's tuner");
	logCleanup.onConnect();
	// onConnect warns about its own failures, so nothing waits on it.
	void onConnect(client, logger, { isRunOn: control.isRunOn, memory }, lineHandlers);
});
client.on("disconnected", () => logger.info("disconnected", "Disconnected from the game's tuner"));
client.on("output", (line) => readLine(line, logger, lineHandlers));

// Raw mode turns Ctrl+C into a key; the signal comes the rest of the time.
process.on("SIGINT", () => interrupt({ control, exitAtOnce }));

// --end-turn-only plays no model, so it applies no saved setup.
const applySaved = (): Promise<void> => started.endTurnOnly ? Promise.resolve() : applySavedSetup(control, settings.config, logger);

const connect = (): void => {
	logger.info("started", "Sentient Systems bridge. Waiting for the game's tuner. Press Ctrl+C to stop.");
	client.connect();

	if (started.window) {
		// No bridge outlives its app, even one that crashed.
		readAppInput(process.stdin, control, logger);
		void startControlHttp(control, logger, feed).then((http) => {
			if (http === undefined) {
				void control.call("quit", { reason: "The control API couldn't start" });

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

const readKeys = (): void => {
	const show = screen === undefined ? showStatus(control, output.print).show : screen.showLog;
	const focusKeys = screen === undefined ? () => undefined : screen.showLog;
	const keysAsk = terminalAsk(terminal);
	const keysAskText = terminalAskText(terminal);
	const picker = pickerIo({ ask: keysAsk, askText: keysAskText }, control, offered, logger);
	const mainMenu = { control, config: settings.config, ask: keysAsk, warn: (text: string) => logger.warn("connection_warning", text) };

	const pickConsoleSetup = (options: Parameters<typeof pickSetup>[3]) => pickSetup(control, settings.config, picker, options);

	const mcpChoice = firstMcpChoice();
	const asks = { ask: keysAsk, askText: keysAskText, askMainMenu: () => askMainMenu(mainMenu), askConnectionHelp: () => askConnectionHelp(terminal, control, mcpChoice), pickSetup: pickConsoleSetup };

	void readConsoleKeys({ screen: screen === undefined ? "line" : "full", control, terminal, ...asks, savedSetup: applySaved(), showStatus: show, focusKeys, paneKey: screen?.paneKey, exitAtOnce });
};

// No top-level await, because the executable's bundle is CommonJS.
void launch({ front, control, endTurnOnly: started.endTurnOnly, connect, readKeys });
