// Tests: docs/design/core/mod/lines/README.md

import { afterEach, describe, expect, test, vi } from "vitest";
import { parseLine, readLine, stripState } from "../src/events.js";
import { Logger } from "../src/log.js";

afterEach(() => {
	vi.restoreAllMocks();
});

describe("stripState", () => {
	test("removes the state prefix", () => {
		expect(stripState("SentientSystemsCore_UI: [SENTIENTSYSTEMS] AGENT_TURN 0")).toBe("[SENTIENTSYSTEMS] AGENT_TURN 0");
	});

	test("leaves a line with no prefix unchanged", () => {
		expect(stripState("[SENTIENTSYSTEMS] AGENT_TURN 0")).toBe("[SENTIENTSYSTEMS] AGENT_TURN 0");
	});

	test("removes only the first prefix", () => {
		expect(stripState("InGame: PlotInfo: x")).toBe("PlotInfo: x");
	});
});

describe("what readLine logs for each event", () => {
	// Reads the line with a debug logger, and returns what it logged.
	function logged(line: string): unknown[] {
		const logger = new Logger("debug");
		const log = vi.spyOn(logger, "log").mockImplementation(() => {});

		readLine(line, logger);

		expect(log).toHaveBeenCalledOnce();

		return log.mock.calls[0];
	}

	test("names a turn by its player ID and game turn", () => {
		expect(logged("[SENTIENTSYSTEMS] AGENT_TURN 0 54")).toEqual(["info", "turn", "Player 0's turn 54 started", { player: 0, turn: 54 }]);
	});

	test("says when a turn starts again", () => {
		expect(logged("[SENTIENTSYSTEMS] AGENT_TURN 0 54 again 1")).toEqual(["info", "turn", "Player 0's turn 54 started again, because the game cancelled its end", { player: 0, turn: 54, again: true }]);
	});

	test("names a turn from an older core mod by its player ID alone", () => {
		expect(logged("[SENTIENTSYSTEMS] AGENT_TURN 0")).toEqual(["info", "turn", "Player 0's turn started", { player: 0 }]);
		expect(logged("[SENTIENTSYSTEMS] AGENT_TURN 0 again")).toEqual(["info", "turn", "Player 0's turn started again, because the game cancelled its end", { player: 0, again: true }]);
	});

	test("names the player a leader screen waits on", () => {
		expect(logged("[SENTIENTSYSTEMS] AGENT_SESSION 0")).toEqual(["info", "session", "A leader screen waits on player 0's answer outside its turn", { player: 0 }]);
	});

	test("names the core version", () => {
		expect(logged("[SENTIENTSYSTEMS] CORE_VERSION 0.1.0")).toEqual(["info", "core_version", "Core mod version is 0.1.0", { version: "0.1.0" }]);
	});

	test("names the state the core mod loaded in", () => {
		expect(logged("[SENTIENTSYSTEMS] CORE_LOADED SentientSystemsCore_UI")).toEqual(["info", "core_loaded", "Core mod loaded in the SentientSystemsCore_UI state", { state: "SentientSystemsCore_UI" }]);
	});

	test.each(["new", "saved"])("says that a %s game waits for the click", (start) => {
		expect(logged(`[SENTIENTSYSTEMS] LOAD_READY ${start}`)).toEqual(["info", "load_ready", `A ${start} game has loaded, and waits for the click on the loading screen's button`, { start }]);
	});

	test("says the game waits for the click, for an older core mod", () => {
		expect(logged("[SENTIENTSYSTEMS] LOAD_READY")).toEqual(["info", "load_ready", "The game has loaded, and waits for the click on the loading screen's button", {}]);
	});

	test("names the turn a game is ready on", () => {
		expect(logged("[SENTIENTSYSTEMS] GAME_READY 1")).toEqual(["info", "game_ready", "The game is ready on turn 1", { turn: 1 }]);
	});

	test("names the turn the player exited on", () => {
		expect(logged("[SENTIENTSYSTEMS] GAME_EXIT 12")).toEqual(["info", "game_exit", "The player exited to the main menu on turn 12", { turn: 12 }]);
	});

	test("gives a save's checkpoint ID and the next one", () => {
		const [saved, next] = ["6b360493-ce51-8f99-ac08-86d7a9590c5c", "6b360495-c891-8959-a557-9dcf383a6d16"];

		expect(logged(`[SENTIENTSYSTEMS] GAME_SAVED ${saved} ${next}`)).toEqual(["info", "checkpoint", `The game saved with checkpoint ID ${saved}, and its next save takes ${next}`, { id: next, before: [saved] }]);
	});

	test("names the victory and the winners of a game that ended", () => {
		expect(logged("[SENTIENTSYSTEMS] GAME_OVER 91 VICTORY_CULTURE 0")).toEqual([
			"info",
			"game_over",
			"The game ended on turn 91 with VICTORY_CULTURE, won by player 0",
			{ turn: 91, victory: "VICTORY_CULTURE", winners: [0] },
		]);
	});

	test("names every player on a winning team", () => {
		expect(logged("[SENTIENTSYSTEMS] GAME_OVER 91 VICTORY_CULTURE 0 2 5")[2]).toBe("The game ended on turn 91 with VICTORY_CULTURE, won by players 0, 2 and 5");
	});

	test("names the defeat of an agent player", () => {
		expect(logged("[SENTIENTSYSTEMS] AGENT_DEFEATED 0 40 DEFEAT_DEFAULT")).toEqual([
			"info",
			"agent_defeated",
			"Player 0 was defeated on turn 40 with DEFEAT_DEFAULT",
			{ player: 0, turn: 40, defeat: "DEFEAT_DEFAULT" },
		]);
	});

	test("says that no agent player is left", () => {
		expect(logged("[SENTIENTSYSTEMS] NO_AGENTS_LEFT 40")).toEqual(["info", "no_agents_left", "No agent player is left alive on turn 40", { turn: 40 }]);
	});

	test("warns about a game option that's off", () => {
		expect(logged("[SENTIENTSYSTEMS] OPTION_OFF QuickCombat")).toEqual([
			"warn",
			"option_off",
			"The game option QuickCombat is off, so the agent's turns run slower. Turn it on in the game's Gameplay options",
			{ option: "QuickCombat" },
		]);
	});

	test("logs an action's done line at the debug level", () => {
		expect(logged("[SENTIENTSYSTEMS] ACTION_DONE 4")).toEqual(["debug", "action_done", "The game showed the effect of the action with watch 4", { token: 4 }]);
	});

	test("names the handler and the message of an error", () => {
		expect(logged("[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated boom")).toEqual(["error", "core_error", "Lua error in OnPlayerTurnActivated: boom", { handler: "OnPlayerTurnActivated", message: "boom" }]);
	});

	test("puts an error's traceback in the fields, not the message", () => {
		expect(logged(String.raw`[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated boom\nstack traceback:\n${"\t"}[C]: in function 'error'`)).toEqual([
			"error",
			"core_error",
			"Lua error in OnPlayerTurnActivated: boom",
			{ handler: "OnPlayerTurnActivated", message: "boom", traceback: "\t[C]: in function 'error'" },
		]);
	});
});

describe("parseLine", () => {
	test("reads the player ID and the game turn of a turn line", () => {
		expect(parseLine("[SENTIENTSYSTEMS] AGENT_TURN 12 54")).toEqual({ result: "event", event: { type: "turn", playerId: 12, turn: 54, again: 0 } });
	});

	test("reads how often a turn has started again", () => {
		expect(parseLine("[SENTIENTSYSTEMS] AGENT_TURN 0 54 again 2")).toEqual({ result: "event", event: { type: "turn", playerId: 0, turn: 54, again: 2 } });
	});

	test("reads a turn line from an older core mod, with no game turn or count", () => {
		expect(parseLine("[SENTIENTSYSTEMS] AGENT_TURN 12")).toEqual({ result: "event", event: { type: "turn", playerId: 12, again: 0 } });
		expect(parseLine("[SENTIENTSYSTEMS] AGENT_TURN 0 again")).toEqual({ result: "event", event: { type: "turn", playerId: 0, again: 1 } });
	});

	test("reads the player ID of a session line", () => {
		expect(parseLine("[SENTIENTSYSTEMS] AGENT_SESSION 3")).toEqual({ result: "event", event: { type: "session", playerId: 3 } });
	});

	test.each(["0.1.0", "12.0.3", "1.0.0-beta.1"])("reads the version %s", (version) => {
		expect(parseLine(`[SENTIENTSYSTEMS] CORE_VERSION ${version}`)).toEqual({ result: "event", event: { type: "version", version } });
	});

	test("reads the state name of a load line", () => {
		expect(parseLine("[SENTIENTSYSTEMS] CORE_LOADED SentientSystemsCore_UI")).toEqual({ result: "event", event: { type: "loaded", context: "SentientSystemsCore_UI" } });
	});

	test.each(["new", "saved"])("reads a line for the loading screen's button in a %s game", (start) => {
		expect(parseLine(`[SENTIENTSYSTEMS] LOAD_READY ${start}`)).toEqual({ result: "event", event: { type: "load_ready", start } });
	});

	test("reads a button line from an older core mod", () => {
		expect(parseLine("[SENTIENTSYSTEMS] LOAD_READY")).toEqual({ result: "event", event: { type: "load_ready" } });
	});

	test("reads the turn of a game line", () => {
		expect(parseLine("[SENTIENTSYSTEMS] GAME_READY 152")).toEqual({ result: "event", event: { type: "game_ready", turn: 152 } });
	});

	test("reads the turn, the victory, and the winners of a game over line", () => {
		expect(parseLine("[SENTIENTSYSTEMS] GAME_OVER 91 VICTORY_CULTURE 0 1")).toEqual({ result: "event", event: { type: "game_over", turn: 91, victory: "VICTORY_CULTURE", winners: [0, 1] } });
	});

	test("reads the checkpoint ID that a win used, and the next one", () => {
		const used = { checkpoint: "6b360493-ce51-8f99-ac08-86d7a9590c5c", next: "6b360495-c891-8959-a557-9dcf383a6d16" };

		expect(parseLine(`[SENTIENTSYSTEMS] GAME_OVER 91 VICTORY_CULTURE 0 1 checkpoint ${used.checkpoint} ${used.next}`)).toEqual({
			result: "event",
			event: { type: "game_over", turn: 91, victory: "VICTORY_CULTURE", winners: [0, 1], used },
		});
	});

	test("logs a checkpoint record after the record of a win", () => {
		const logger = new Logger("error");
		const log = vi.spyOn(logger, "log").mockImplementation(() => undefined);

		readLine("[SENTIENTSYSTEMS] GAME_OVER 91 VICTORY_CULTURE 0 checkpoint 6b360493-ce51-8f99-ac08-86d7a9590c5c 6b360495-c891-8959-a557-9dcf383a6d16", logger);

		expect(log.mock.calls.map(([, event, , fields]) => [event, fields])).toEqual([
			["game_over", { turn: 91, victory: "VICTORY_CULTURE", winners: [0] }],
			["checkpoint", { id: "6b360495-c891-8959-a557-9dcf383a6d16", before: ["6b360493-ce51-8f99-ac08-86d7a9590c5c"] }],
		]);
	});

	test("reads the player, the turn, and the defeat of a defeat line", () => {
		expect(parseLine("[SENTIENTSYSTEMS] AGENT_DEFEATED 3 40 DEFEAT_DEFAULT")).toEqual({ result: "event", event: { type: "agent_defeated", playerId: 3, turn: 40, defeat: "DEFEAT_DEFAULT" } });
	});

	test("reads the turn of a line for no agent left", () => {
		expect(parseLine("[SENTIENTSYSTEMS] NO_AGENTS_LEFT 40")).toEqual({ result: "event", event: { type: "no_agents_left", turn: 40 } });
	});

	test("reads the turn of an exit line", () => {
		expect(parseLine("[SENTIENTSYSTEMS] GAME_EXIT 40")).toEqual({ result: "event", event: { type: "game_exit", turn: 40 } });
	});

	test("reads the option of an option line", () => {
		expect(parseLine("[SENTIENTSYSTEMS] OPTION_OFF QuickMovement")).toEqual({ result: "event", event: { type: "option_off", option: "QuickMovement" } });
	});

	test("reads an error's message with its spaces", () => {
		expect(parseLine("[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated attempt to index a nil value")).toEqual({
			result: "event",
			event: { type: "error", handler: "OnPlayerTurnActivated", message: "attempt to index a nil value" },
		});
	});

	test("keeps double spaces and tabs in an error's message", () => {
		expect(parseLine("[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated a  b\tc")).toMatchObject({ event: { message: "a  b\tc" } });
	});

	test("turns \\p in an error back into a percent sign", () => {
		expect(parseLine("[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated invalid option '\\ps' at 50\\p done, with a \\\\p backslash")).toMatchObject({
			event: { message: "invalid option '%s' at 50% done, with a \\p backslash" },
		});
	});

	test("turns the escapes in an error back into a newline and a backslash", () => {
		expect(parseLine("[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated line one\\nline two with a \\\\ backslash")).toMatchObject({
			event: { message: "line one\nline two with a \\ backslash" },
		});
	});

	test("leaves an unknown escape as it is", () => {
		expect(parseLine("[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated C:\\temp")).toMatchObject({ event: { message: "C:\\temp" } });
	});

	// A real line from 2026-10-23, with its trace cut short.
	test("splits the traceback off an error from the game", () => {
		const line = "SentientSystemsCore_UI: [SENTIENTSYSTEMS] ERROR ProbeNil [string \"(function()...\"]:5: attempt to index a nil value\\nstack traceback:\\n\t[string \"(function()...\"]:5: in function '(anonymous)'\\n\t[C]: in function 'pcall'";

		expect(parseLine(stripState(line))).toEqual({
			result: "event",
			event: {
				type: "error",
				handler: "ProbeNil",
				message: "[string \"(function()...\"]:5: attempt to index a nil value",
				traceback: "\t[string \"(function()...\"]:5: in function '(anonymous)'\n\t[C]: in function 'pcall'",
			},
		});
	});

	// A real line from 2026-10-23; String.raw keeps its escaped backslashes.
	test("cuts the paths in an error from the game down to the game's folder", () => {
		const path = String.raw`C:\\Users\\lion1\\OneDrive\\Documents\\My Games\\Sid Meier's Civilization VI\\Mods\\SentientSystemsCore\\UI\\SentientSystemsCore_UI.lua`;
		const line = String.raw`[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated ${path}:38: test\nstack traceback:\n${"\t"}[C]: in function 'error'\n${"\t"}${path}:38: in function 'OnPlayerTurnActivated'`;
		const short = String.raw`Sid Meier's Civilization VI\Mods\SentientSystemsCore\UI\SentientSystemsCore_UI.lua`;

		expect(parseLine(line)).toMatchObject({
			event: { message: `${short}:38: test`, traceback: `\t[C]: in function 'error'\n\t${short}:38: in function 'OnPlayerTurnActivated'` },
		});
	});

	test("cuts a path in the game's install folder", () => {
		const line = String.raw`[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated C:\\Program Files (x86)\\Steam\\steamapps\\common\\Sid Meier's Civilization VI\\Base\\Assets\\UI\\InGame.lua:12: boom`;

		expect(parseLine(line)).toMatchObject({ event: { message: String.raw`Sid Meier's Civilization VI\Base\Assets\UI\InGame.lua:12: boom` } });
	});

	test("cuts a path at the first game folder in it", () => {
		const line = String.raw`[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated D:\\Sid Meier's Civilization VI\\Sid Meier's Civilization VI\\x.lua:1: boom`;

		expect(parseLine(line)).toMatchObject({ event: { message: String.raw`Sid Meier's Civilization VI\Sid Meier's Civilization VI\x.lua:1: boom` } });
	});

	test("leaves a path outside the game's folder as it is", () => {
		const line = String.raw`[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated C:\\Users\\me\\x.lua:1: boom`;

		expect(parseLine(line)).toMatchObject({ event: { message: String.raw`C:\Users\me\x.lua:1: boom` } });
	});

	test.each([
		{ name: "a game print", line: "PlotInfo::OnCitySelectionChanged" },
		{ name: "an empty line", line: "" },
		{ name: "the tag inside a line", line: "said [SENTIENTSYSTEMS] AGENT_TURN 0" },
		{ name: "the tag with no space after it", line: "[SENTIENTSYSTEMS]AGENT_TURN 0" },
		{ name: "a line with its state prefix still on", line: "SentientSystemsCore_UI: [SENTIENTSYSTEMS] AGENT_TURN 0" },
	])("ignores $name", ({ line }) => {
		expect(parseLine(line)).toEqual({ result: "untagged" });
	});

	test.each([
		{ name: "the tag alone", line: "[SENTIENTSYSTEMS]", reason: "The line has no kind" },
		{ name: "the tag and a space", line: "[SENTIENTSYSTEMS] ", reason: "The line has no kind" },
		{ name: "an unknown kind", line: "[SENTIENTSYSTEMS] STATE_READY", reason: "STATE_READY is not a known kind" },
		{ name: "a turn with no player ID", line: "[SENTIENTSYSTEMS] AGENT_TURN", reason: "AGENT_TURN needs a player ID, the turn, and an optional \"again\" with its count, and got \"\"" },
		{ name: "a turn with nil", line: "[SENTIENTSYSTEMS] AGENT_TURN nil", reason: "AGENT_TURN needs a player ID, the turn, and an optional \"again\" with its count, and got \"nil\"" },
		{ name: "a negative player ID", line: "[SENTIENTSYSTEMS] AGENT_TURN -1", reason: "AGENT_TURN needs a player ID, the turn, and an optional \"again\" with its count, and got \"-1\"" },
		{ name: "a word other than again", line: "[SENTIENTSYSTEMS] AGENT_TURN 0 later", reason: "AGENT_TURN needs a player ID, the turn, and an optional \"again\" with its count, and got \"0 later\"" },
		{ name: "a third number", line: "[SENTIENTSYSTEMS] AGENT_TURN 0 1 2", reason: "AGENT_TURN needs a player ID, the turn, and an optional \"again\" with its count, and got \"0 1 2\"" },
		{ name: "a turn that isn't a number", line: "[SENTIENTSYSTEMS] AGENT_TURN 0 soon", reason: "AGENT_TURN needs a player ID, the turn, and an optional \"again\" with its count, and got \"0 soon\"" },
		{ name: "a count that isn't a number", line: "[SENTIENTSYSTEMS] AGENT_TURN 0 1 again soon", reason: "AGENT_TURN needs a player ID, the turn, and an optional \"again\" with its count, and got \"0 1 again soon\"" },
		{ name: "a second count", line: "[SENTIENTSYSTEMS] AGENT_TURN 0 1 again 1 2", reason: "AGENT_TURN needs a player ID, the turn, and an optional \"again\" with its count, and got \"0 1 again 1 2\"" },
		{ name: "a session with no player ID", line: "[SENTIENTSYSTEMS] AGENT_SESSION", reason: "AGENT_SESSION needs one player ID, and got \"\"" },
		{ name: "a session with two player IDs", line: "[SENTIENTSYSTEMS] AGENT_SESSION 0 1", reason: "AGENT_SESSION needs one player ID, and got \"0 1\"" },
		{ name: "a missing version", line: "[SENTIENTSYSTEMS] CORE_VERSION nil", reason: "CORE_VERSION needs one version, and got \"nil\"" },
		{ name: "a version with two parts", line: "[SENTIENTSYSTEMS] CORE_VERSION 0.1", reason: "CORE_VERSION needs one version, and got \"0.1\"" },
		{ name: "two versions", line: "[SENTIENTSYSTEMS] CORE_VERSION 0.1.0 0.2.0", reason: "CORE_VERSION needs one version, and got \"0.1.0 0.2.0\"" },
		{ name: "a load line with no state name", line: "[SENTIENTSYSTEMS] CORE_LOADED", reason: "CORE_LOADED needs one state name, and got \"\"" },
		{ name: "a state name with a colon", line: "[SENTIENTSYSTEMS] CORE_LOADED InGame:", reason: "CORE_LOADED needs one state name, and got \"InGame:\"" },
		{ name: "two state names", line: "[SENTIENTSYSTEMS] CORE_LOADED InGame PlotInfo", reason: "CORE_LOADED needs one state name, and got \"InGame PlotInfo\"" },
		{ name: "a button line with a turn", line: "[SENTIENTSYSTEMS] LOAD_READY 1", reason: "LOAD_READY needs \"new\" or \"saved\", and got \"1\"" },
		{ name: "a button line with two starts", line: "[SENTIENTSYSTEMS] LOAD_READY new saved", reason: "LOAD_READY needs \"new\" or \"saved\", and got \"new saved\"" },
		{ name: "a save with one ID", line: "[SENTIENTSYSTEMS] GAME_SAVED 6b360493-ce51-8f99-ac08-86d7a9590c5c", reason: "GAME_SAVED needs the save's checkpoint ID and the next one, and got \"6b360493-ce51-8f99-ac08-86d7a9590c5c\"" },
		{ name: "a save with nil", line: "[SENTIENTSYSTEMS] GAME_SAVED nil 6b360495-c891-8959-a557-9dcf383a6d16", reason: "GAME_SAVED needs the save's checkpoint ID and the next one, and got \"nil 6b360495-c891-8959-a557-9dcf383a6d16\"" },
		{ name: "a game line with no turn", line: "[SENTIENTSYSTEMS] GAME_READY", reason: "GAME_READY needs one turn, and got \"\"" },
		{ name: "a game line with nil", line: "[SENTIENTSYSTEMS] GAME_READY nil", reason: "GAME_READY needs one turn, and got \"nil\"" },
		{ name: "a negative turn", line: "[SENTIENTSYSTEMS] GAME_READY -1", reason: "GAME_READY needs one turn, and got \"-1\"" },
		{ name: "two turns", line: "[SENTIENTSYSTEMS] GAME_READY 1 2", reason: "GAME_READY needs one turn, and got \"1 2\"" },
		{ name: "an exit line with no turn", line: "[SENTIENTSYSTEMS] GAME_EXIT", reason: "GAME_EXIT needs one turn, and got \"\"" },
		{ name: "a game over line with no winner", line: "[SENTIENTSYSTEMS] GAME_OVER 91 VICTORY_CULTURE", reason: "GAME_OVER needs the turn, the victory, the winners' player IDs, and an optional \"checkpoint\" with two IDs, and got \"91 VICTORY_CULTURE\"" },
		{ name: "a game over line with no turn", line: "[SENTIENTSYSTEMS] GAME_OVER VICTORY_CULTURE 0", reason: "GAME_OVER needs the turn, the victory, the winners' player IDs, and an optional \"checkpoint\" with two IDs, and got \"VICTORY_CULTURE 0\"" },
		{ name: "a victory in lowercase", line: "[SENTIENTSYSTEMS] GAME_OVER 91 culture 0", reason: "GAME_OVER needs the turn, the victory, the winners' player IDs, and an optional \"checkpoint\" with two IDs, and got \"91 culture 0\"" },
		{ name: "a winner that isn't an ID", line: "[SENTIENTSYSTEMS] GAME_OVER 91 VICTORY_CULTURE 0 nil", reason: "GAME_OVER needs the turn, the victory, the winners' player IDs, and an optional \"checkpoint\" with two IDs, and got \"91 VICTORY_CULTURE 0 nil\"" },
		{ name: "a game over line with one checkpoint ID", line: "[SENTIENTSYSTEMS] GAME_OVER 91 VICTORY_CULTURE 0 checkpoint x", reason: "GAME_OVER needs the turn, the victory, the winners' player IDs, and an optional \"checkpoint\" with two IDs, and got \"91 VICTORY_CULTURE 0 checkpoint x\"" },
		{ name: "an empty game over line", line: "[SENTIENTSYSTEMS] GAME_OVER", reason: "GAME_OVER needs the turn, the victory, the winners' player IDs, and an optional \"checkpoint\" with two IDs, and got \"\"" },
		{ name: "a defeat line with no defeat", line: "[SENTIENTSYSTEMS] AGENT_DEFEATED 0 40", reason: "AGENT_DEFEATED needs a player ID, the turn, and the defeat, and got \"0 40\"" },
		{ name: "a defeat line with a bad player", line: "[SENTIENTSYSTEMS] AGENT_DEFEATED x 40 DEFEAT_DEFAULT", reason: "AGENT_DEFEATED needs a player ID, the turn, and the defeat, and got \"x 40 DEFEAT_DEFAULT\"" },
		{ name: "a line for no agent left with no turn", line: "[SENTIENTSYSTEMS] NO_AGENTS_LEFT", reason: "NO_AGENTS_LEFT needs one turn, and got \"\"" },
		{ name: "an option line with no option", line: "[SENTIENTSYSTEMS] OPTION_OFF", reason: "OPTION_OFF needs one option, and got \"\"" },
		{ name: "an option with a dot", line: "[SENTIENTSYSTEMS] OPTION_OFF Quick.Combat", reason: "OPTION_OFF needs one option, and got \"Quick.Combat\"" },
		{ name: "two options", line: "[SENTIENTSYSTEMS] OPTION_OFF QuickCombat QuickMovement", reason: "OPTION_OFF needs one option, and got \"QuickCombat QuickMovement\"" },
		{ name: "an error with no handler", line: "[SENTIENTSYSTEMS] ERROR", reason: "ERROR needs a handler name and a message, and got \"\"" },
		{ name: "an error with no message", line: "[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated", reason: "ERROR needs a handler name and a message, and got \"OnPlayerTurnActivated\"" },
		{ name: "an error with a bad handler name", line: "[SENTIENTSYSTEMS] ERROR On.Turn boom", reason: "ERROR needs a handler name and a message, and got \"On.Turn boom\"" },
	])("reports $name as invalid", ({ line, reason }) => {
		expect(parseLine(line)).toEqual({ result: "invalid", reason });
	});
});

describe("readLine", () => {
	const logger = new Logger("debug");

	test("logs and returns the event in a line with its state prefix", () => {
		const print = vi.spyOn(console, "log").mockImplementation(() => {});

		expect(readLine("SentientSystemsCore_UI: [SENTIENTSYSTEMS] AGENT_TURN 0", logger)).toEqual({ type: "turn", playerId: 0, again: 0 });
		expect(print).toHaveBeenCalledWith(expect.stringMatching(/ {2}Player 0's turn started$/));
	});

	test("logs an error line as an error, on stderr", () => {
		const logged = vi.spyOn(console, "log").mockImplementation(() => {});
		const print = vi.spyOn(console, "error").mockImplementation(() => {});

		expect(readLine("SentientSystemsCore_UI: [SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated boom", logger)).toEqual({ type: "error", handler: "OnPlayerTurnActivated", message: "boom" });
		expect(print).toHaveBeenCalledWith(expect.stringMatching(/ {2}error: Lua error in OnPlayerTurnActivated: boom$/));
		expect(logged).not.toHaveBeenCalled();
	});

	test("reads a command's line, which has no prefix", () => {
		vi.spyOn(console, "log").mockImplementation(() => {});

		expect(readLine("[SENTIENTSYSTEMS] CORE_VERSION 0.1.0", logger)).toEqual({ type: "version", version: "0.1.0" });
	});

	test("chooses the log file before it logs the event, and hands the event to onEvent after", () => {
		const order: string[] = [];

		vi.spyOn(console, "log").mockImplementation(() => order.push("logged"));
		readLine("[SENTIENTSYSTEMS] LOAD_READY", logger, { chooseLogFile: (event) => order.push(`file ${event.type}`), onEvent: (event) => order.push(`event ${event.type}`) });

		expect(order).toEqual(["file load_ready", "logged", "event load_ready"]);
	});

	test("calls no handler for a line with no event", () => {
		const handlers = { chooseLogFile: vi.fn(), onEvent: vi.fn() };

		vi.spyOn(console, "warn").mockImplementation(() => {});
		readLine("InGame: Loading InGame UI", logger, handlers);
		readLine("[SENTIENTSYSTEMS] GAME_READY nil", logger, handlers);

		expect(handlers.chooseLogFile).not.toHaveBeenCalled();
		expect(handlers.onEvent).not.toHaveBeenCalled();
	});

	test("warns about a tagged line that doesn't parse, with the whole line", () => {
		const print = vi.spyOn(console, "warn").mockImplementation(() => {});

		expect(readLine("SentientSystemsCore_UI: [SENTIENTSYSTEMS] AGENT_TURN nil", logger)).toBeUndefined();
		expect(print).toHaveBeenCalledWith(expect.stringMatching(/warning: AGENT_TURN needs a player ID, the turn, and an optional "again" with its count, and got "nil": SentientSystemsCore_UI: \[SENTIENTSYSTEMS\] AGENT_TURN nil$/));
	});

	test("ignores an untagged line", () => {
		const logged = vi.spyOn(console, "log").mockImplementation(() => {});
		const warned = vi.spyOn(console, "warn").mockImplementation(() => {});

		expect(readLine("InGame: Loading InGame UI", logger)).toBeUndefined();
		expect(logged).not.toHaveBeenCalled();
		expect(warned).not.toHaveBeenCalled();
	});
});
