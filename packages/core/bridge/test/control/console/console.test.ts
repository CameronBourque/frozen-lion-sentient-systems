// Tests: docs/design/core/bridge-window/console/keys.md

import { type Mock, describe, expect, test, vi } from "vitest";
import { type ConsoleIo, interrupt, printLines, readConsoleKeys, showStatus } from "../../../src/control/console/console.js";
import { createPane } from "../../../src/control/console/pane.js";
import { actionsFor } from "../../../src/control/actions.js";
import type { LimitsStatus } from "../../../src/control/limits.js";
import type { BridgeSession, RunPhase, SessionStatus } from "../../../src/control/session-store.js";
import type { ConnectionKind } from "../../../src/config.js";
import { fakeTerminal } from "../../model/fake-terminal.js";
import { fakeCall } from "../fake-call.js";
import { limitsWith, sessionStatus } from "../session-status.js";

// What the session spent, with no limits.
function spent(tokensPerSession: number, costPerSession = 0): LimitsStatus {
	return limitsWith({}, { tokensPerSession, costPerSession });
}

function printed(statuses: SessionStatus[], show = false): string[] {
	const written: string[] = [];
	let listener: ((status: SessionStatus) => void) | undefined;
	const view = showStatus({
		onStatus: (added) => {
			listener = added;

			return () => {
				listener = undefined;
			};
		},
		status: () => statuses.at(-1) ?? sessionStatus(),
	}, (text) => written.push(text));

	statuses.forEach((status) => listener?.(status));

	if (show) {
		view.show();
	}

	view.stop();
	statuses.forEach((status) => listener?.(status));

	return written;
}

function lines(status: SessionStatus): string[] {
	return printed([status])[0].trim().split("\n");
}

describe("showStatus", () => {
	test("shows the turns the session played against its turn limit", () => {
		const limits = limitsWith({ turnsPerSession: 10 }, { turnsPerSession: 7 }, ["turnsPerSession"]);

		expect(lines(sessionStatus({ limits }))[0]).toBe("Sentient Systems   model-a   running   turn 42   7 of 10 turns");
	});

	test("leaves out the turns left and the cost with no limit", () => {
		expect(lines(sessionStatus({ limits: spent(41200) }))).toEqual([
			"Sentient Systems   model-a   running   turn 42",
			"Session spend: 41,200 tokens",
			"",
			"[x] Stop   [space] Pause   [l] Limits   [enter] Status   [q] Quit",
		]);
	});

	test.each<[RunPhase, string]>([
		["idle", "[s] Start   [e] Setup   [l] Limits   [esc] Main menu   [enter] Status   [q] Quit"],
		["running", "[x] Stop   [space] Pause   [l] Limits   [enter] Status   [q] Quit"],
		["paused", "[x] Stop   [space] Resume   [l] Limits   [enter] Status   [q] Quit"],
		["stopping", "[l] Limits   [enter] Status   [q] Quit"],
	])("offers only the keys that act while %s", (phase, keys) => {
		expect(lines(sessionStatus({ phase }))[3]).toBe(keys);
	});

	test("offers the Connection help, the Main menu, Enter, and Quit with MCP", () => {
		expect(lines(sessionStatus({ phase: "idle", connection: "mcp" }))[3]).toBe("[h] Connection help   [esc] Main menu   [enter] Status   [q] Quit");
	});

	test("offers only Enter while the bridge quits, since no call acts", () => {
		expect(lines(sessionStatus({ session: "quitting", phase: "stopping" }))[3]).toBe("[enter] Status");
	});

	test("offers a key whose action acts by the status's actions, not the phase", () => {
		const actions = { ...actionsFor({ session: "ready", connection: "agent", phase: "running", setup: "applied", signIn: { state: "none" } }), limits: { acts: false as const, reason: "test" } };

		expect(lines(sessionStatus({ actions }))[3]).toBe("[x] Stop   [space] Pause   [enter] Status   [q] Quit");
	});

	test("offers no Start with no setup applied", () => {
		expect(lines(sessionStatus({ phase: "idle", setup: "none", model: undefined, mode: undefined }))).toEqual([
			"Sentient Systems   no model   idle   turn 42",
			"Session spend: 0 tokens",
			"",
			"[e] Setup   [l] Limits   [esc] Main menu   [enter] Status   [q] Quit",
		]);
	});

	test("shows a setup that is checked in place of the phase, with no Start or Setup", () => {
		expect(lines(sessionStatus({ phase: "idle", setup: "checking" }))).toEqual([
			"Sentient Systems   model-a   checking setup   turn 42",
			"Session spend: 0 tokens",
			"",
			"[l] Limits   [enter] Status   [q] Quit",
		]);
	});

	test("shows the spend against its limits", () => {
		const status = sessionStatus({ limits: limitsWith({ tokensPerSession: 2000000, costPerSession: 5 }, { tokensPerSession: 41200, costPerSession: 0.375 }) });

		expect(lines(status)[1]).toBe("Session spend: 41,200 of 2,000,000 tokens, $0.38 of $5.00");
	});

	test("marks a spend over its limit", () => {
		const status = sessionStatus({ limits: limitsWith({ tokensPerSession: 40000 }, { tokensPerSession: 41200, costPerSession: 0.38 }) });

		expect(lines(status)[1]).toBe("Session spend: 41,200 of 40,000 tokens (limit reached), $0.38");
	});

	test("names the agents with no model, and leaves out an unknown turn", () => {
		expect(lines(sessionStatus({ phase: "idle", model: undefined, mode: undefined, turn: undefined }))[0]).toBe("Sentient Systems   no model   idle");
		expect(lines(sessionStatus({ phase: "idle", model: undefined, mode: "end-turn-only" }))[0]).toBe("Sentient Systems   end turn only   idle   turn 42");
	});

	test("shows a paused run", () => {
		expect(lines(sessionStatus({ phase: "paused" }))[0]).toBe("Sentient Systems   model-a   paused   turn 42");
	});

	test("show prints the status lines again, with no change", () => {
		const written = printed([sessionStatus()], true);

		expect(written).toHaveLength(2);
		expect(written[1]).toBe(written[0]);
	});

	test("prints again only when the phase changes, not on a new turn, a turn count, or a spend", () => {
		const limits = limitsWith({ turnsPerSession: 10 }, { turnsPerSession: 1 }, ["turnsPerSession"]);
		const statuses = [
			sessionStatus(),
			sessionStatus({ turn: 43 }),
			sessionStatus({ turn: 43, limits }),
			sessionStatus({ limits: spent(100) }),
			sessionStatus({ phase: "stopping", limits: spent(100) }),
		];

		expect(printed(statuses)).toEqual([
			"\nSentient Systems   model-a   running   turn 42\nSession spend: 0 tokens\n\n[x] Stop   [space] Pause   [l] Limits   [enter] Status   [q] Quit\n",
			"\nSentient Systems   model-a   stopping   turn 42\nSession spend: 100 tokens\n\n[l] Limits   [enter] Status   [q] Quit\n",
		]);
	});

	test("prints again when a setup is checked and applied, or the model changes, with the phase unchanged", () => {
		const statuses = [
			sessionStatus({ phase: "idle", setup: "none", model: undefined, mode: undefined }),
			sessionStatus({ phase: "idle", setup: "checking", model: undefined, mode: undefined }),
			sessionStatus({ phase: "idle" }),
			sessionStatus({ phase: "idle", model: { provider: "openai", id: "model-b", effort: "", priced: true } }),
		];

		expect(printed(statuses).map((text) => text.split("\n")[1])).toEqual([
			"Sentient Systems   no model   idle   turn 42",
			"Sentient Systems   no model   checking setup   turn 42",
			"Sentient Systems   model-a   idle   turn 42",
			"Sentient Systems   model-b   idle   turn 42",
		]);
	});
});

type FakeCommand = "start" | "stop" | "pause" | "resume" | "quit" | "main-menu" | "limits" | "use-config-value";

type FakeCommands = Record<FakeCommand, Mock<(input?: unknown) => unknown>>;

type FakeIo = ConsoleIo & { terminal: ReturnType<typeof fakeTerminal>; commands: FakeCommands };

type ScreenState = Pick<SessionStatus, "session" | "connection" | "setup">;
type FakeScreen = Partial<ScreenState> & { chooses?: ConnectionKind };

// Calls change the status as the control layer's do; Enter ends the help.
function fakeIo(phase: RunPhase = "running", started: Promise<void> = Promise.resolve(), answer: Promise<number | undefined> = Promise.resolve(0), session: BridgeSession = "ready", { chooses = "agent", ...screen }: FakeScreen = {}): FakeIo {
	let current = phase;
	let now: ScreenState = { session, connection: "agent", setup: "applied", ...screen };
	const commands: FakeCommands = {
		start: vi.fn(() => ({ ok: true, done: started })),
		stop: vi.fn(() => ({ ok: true, done: Promise.resolve() })),
		pause: vi.fn(() => {
			current = current === "running" ? "paused" : current;

			return { ok: true };
		}),
		resume: vi.fn(() => {
			current = current === "paused" ? "running" : current;

			return { ok: true };
		}),
		quit: vi.fn(() => {
			now = { ...now, session: "quitting" };

			return { ok: true, done: Promise.resolve() };
		}),
		"main-menu": vi.fn(() => {
			now = { ...now, connection: "none" };

			return { ok: true };
		}),
		limits: vi.fn(() => ({ ok: true })),
		"use-config-value": vi.fn(() => ({ ok: true })),
	};

	return {
		screen: "line",
		commands,
		control: {
			call: fakeCall((name, input) => commands[name as keyof FakeCommands](input)),
			status: () => sessionStatus({ phase: current, ...now }),
			onStatus: () => () => undefined,
		},
		terminal: fakeTerminal(),
		ask: vi.fn(() => answer),
		askText: vi.fn(() => Promise.resolve(undefined)),
		askMainMenu: vi.fn<ConsoleIo["askMainMenu"]>(() => {
			now = { ...now, connection: chooses };

			return Promise.resolve("chosen");
		}),
		askConnectionHelp: vi.fn<ConsoleIo["askConnectionHelp"]>(() => Promise.resolve("done")),
		pickSetup: vi.fn<ConsoleIo["pickSetup"]>(() => {
			now = { ...now, setup: "applied" };

			return Promise.resolve("applied");
		}),
		savedSetup: Promise.resolve(),
		showStatus: vi.fn(),
		focusKeys: vi.fn(),
		exitAtOnce: vi.fn(),
	};
}

// A key pressed with no reader is lost, so a press waits for the next one.
async function press(io: ReturnType<typeof fakeIo>, name: string, ctrl = false): Promise<void> {
	await vi.waitFor(() => expect(io.terminal.readers()).toBe(1));
	io.terminal.press({ name, ctrl });
}

async function close(io: ReturnType<typeof fakeIo>, reading: Promise<void>): Promise<void> {
	await vi.waitFor(() => expect(io.terminal.readers()).toBe(1));
	io.terminal.input.emit("end");
	await reading;
}

// In an object, since awaiting the reading itself waits for it to end.
async function startReading(io: ReturnType<typeof fakeIo>): Promise<{ reading: Promise<void> }> {
	const reading = readConsoleKeys(io);

	await vi.waitFor(() => expect(io.terminal.readers()).toBe(1));
	expect(io.showStatus).toHaveBeenCalledOnce();
	vi.mocked(io.showStatus).mockClear();

	return { reading };
}

describe("printLines", () => {
	test("prints each new line of the pane at its level until it stops", () => {
		const pane = createPane();
		const print = vi.fn();

		pane.add("before");

		const stop = printLines(pane, print);

		pane.add("seen", "warn");
		stop();
		pane.add("unseen");

		expect(print).toHaveBeenCalledExactlyOnceWith("seen", "warn");
	});
});

describe("readConsoleKeys", () => {
	test("prints the status lines as it starts, before any key", async () => {
		const io = fakeIo("idle");
		const reading = readConsoleKeys(io);

		await vi.waitFor(() => expect(io.showStatus).toHaveBeenCalledOnce());
		await close(io, reading);
	});

	test("gives the keys back to the key table before each read, once a key's menu is done", async () => {
		const io = fakeIo("idle");
		const { reading } = await startReading(io);

		expect(io.focusKeys).toHaveBeenCalledOnce();
		await press(io, "e");
		await vi.waitFor(() => expect(io.focusKeys).toHaveBeenCalledTimes(2));
		expect(vi.mocked(io.focusKeys).mock.invocationCallOrder[1]).toBeGreaterThan(vi.mocked(io.pickSetup).mock.invocationCallOrder[0]);
		await close(io, reading);
	});

	test("s starts with no run, x stops a run, and q quits, and other keys do nothing", async () => {
		const idle = fakeIo("idle");
		const running = fakeIo("running");
		const readings = [(await startReading(idle)).reading, (await startReading(running)).reading];

		await press(idle, "a");
		idle.terminal.input.emit("keypress", "1", undefined);
		await press(idle, "s");
		await press(running, "x");
		await press(running, "q");
		await close(idle, readings[0]);
		await close(running, readings[1]);

		expect(idle.commands.start).toHaveBeenCalledOnce();
		expect(running.commands.stop).toHaveBeenCalledWith({ reason: "x was pressed" });
		expect(running.commands.quit).toHaveBeenCalledWith({ reason: "q was pressed" });
		// Raw mode turns on once and stays on between the keys.
		expect(idle.terminal.raw).toEqual([true]);
	});

	test("passes the pane's keys to the pane before the key table, and the rest to the table", async () => {
		const io = fakeIo("idle");
		const scrolled = vi.fn();
		const paneKey = vi.fn((name: string) => name === "pageup" || name === "q" ? scrolled : undefined);
		const { reading } = await startReading({ ...io, paneKey });

		await press(io, "pageup");
		await press(io, "q");
		await press(io, "s");
		await close(io, reading);

		expect(scrolled).toHaveBeenCalledTimes(2);
		expect(io.commands.quit).not.toHaveBeenCalled();
		expect(io.commands.start).toHaveBeenCalledOnce();
	});

	test("passes over a key in a phase where the key line leaves it out", async () => {
		const idle = fakeIo("idle");
		const running = fakeIo("running");
		const readings = [(await startReading(idle)).reading, (await startReading(running)).reading];

		await press(idle, "x");
		await press(idle, "space");
		await press(running, "s");
		await press(running, "e");
		await close(idle, readings[0]);
		await close(running, readings[1]);

		expect(idle.commands.stop).not.toHaveBeenCalled();
		expect(idle.commands.pause).not.toHaveBeenCalled();
		expect(running.commands.start).not.toHaveBeenCalled();
		expect(running.pickSetup).not.toHaveBeenCalled();
	});

	test("passes over a key whose action doesn't act while the bridge quits, and Enter still prints", async () => {
		const io = fakeIo("stopping", undefined, undefined, "quitting");
		const { reading } = await startReading(io);

		await press(io, "q");
		await press(io, "l");
		await press(io, "return");
		await close(io, reading);

		expect(io.commands.quit).not.toHaveBeenCalled();
		expect(io.ask).not.toHaveBeenCalled();
		expect(io.showStatus).toHaveBeenCalledOnce();
	});

	test("Space pauses a run that plays, and resumes a paused one", async () => {
		const running = fakeIo("running");
		const paused = fakeIo("paused");
		const readings = [(await startReading(running)).reading, (await startReading(paused)).reading];

		await press(running, "space");
		await press(paused, "space");
		await close(running, readings[0]);
		await close(paused, readings[1]);

		expect(running.commands.pause).toHaveBeenCalledOnce();
		expect(running.commands.resume).not.toHaveBeenCalled();
		expect(paused.commands.resume).toHaveBeenCalledOnce();
		expect(paused.commands.pause).not.toHaveBeenCalled();
	});

	test("reads no key until a start has asked the game for its turn", async () => {
		let resynced: () => void = () => undefined;
		const io = fakeIo("idle", new Promise((resolve) => {
			resynced = resolve;
		}));
		const { reading } = await startReading(io);

		await press(io, "s");
		await vi.waitFor(() => expect(io.commands.start).toHaveBeenCalledOnce());

		expect(io.terminal.readers()).toBe(0);

		resynced();
		await vi.waitFor(() => expect(io.terminal.readers()).toBe(1));
		await close(io, reading);

		expect(io.commands.quit).not.toHaveBeenCalled();
	});

	test("reads no key while the Limits menu asks, so the menu gets them", async () => {
		let answer: (row: number) => void = () => undefined;
		const io = fakeIo("running", undefined, new Promise((resolve) => {
			answer = resolve;
		}));
		const { reading } = await startReading(io);

		await press(io, "l");
		await vi.waitFor(() => expect(io.ask).toHaveBeenCalledOnce());

		expect(io.terminal.readers()).toBe(0);

		answer(5);
		await close(io, reading);

		expect(io.commands.quit).not.toHaveBeenCalled();
	});

	test("l pauses a run that plays while the menu is open, and resumes it on Back, whose status change prints the status lines", async () => {
		let answer: (row: number) => void = () => undefined;
		const io = fakeIo("running", undefined, new Promise((resolve) => {
			answer = resolve;
		}));
		const { reading } = await startReading(io);

		await press(io, "l");
		await vi.waitFor(() => expect(io.ask).toHaveBeenCalledOnce());

		expect(io.control.status().phase).toBe("paused");

		answer(5);
		await close(io, reading);

		expect(io.commands.resume).toHaveBeenCalledOnce();
		expect(io.control.status().phase).toBe("running");
		expect(io.showStatus).not.toHaveBeenCalled();
	});

	test.each<RunPhase>(["paused", "idle"])("l leaves a run that is %s as it is, and prints the status lines when the menu closes", async (phase) => {
		const io = fakeIo(phase, undefined, Promise.resolve(5));
		const { reading } = await startReading(io);

		await press(io, "l");
		await close(io, reading);

		expect(io.commands.pause).not.toHaveBeenCalled();
		expect(io.commands.resume).not.toHaveBeenCalled();
		expect(io.control.status().phase).toBe(phase);
		expect(io.showStatus).toHaveBeenCalledOnce();
	});

	test("a run that stops while the menu is open isn't resumed, and the status lines print", async () => {
		let answer: (row: number) => void = () => undefined;
		const io = fakeIo("running", undefined, new Promise((resolve) => {
			answer = resolve;
		}));
		const { reading } = await startReading(io);

		await press(io, "l");
		await vi.waitFor(() => expect(io.ask).toHaveBeenCalledOnce());
		io.control.status = () => sessionStatus({ phase: "idle" });
		answer(5);
		await close(io, reading);

		expect(io.commands.resume).not.toHaveBeenCalled();
		expect(io.showStatus).toHaveBeenCalledOnce();
	});

	test("a menu that throws still resumes the run it paused", async () => {
		const failed = Promise.reject(new Error("menu failed"));

		// The rejection waits for the menu, so give it a handler now.
		failed.catch(() => undefined);

		const io = fakeIo("running", undefined, failed);
		const { reading } = await startReading(io);

		await press(io, "l");

		await expect(reading).rejects.toThrow("menu failed");
		expect(io.commands.resume).toHaveBeenCalledOnce();
		expect(io.control.status().phase).toBe("running");
	});

	test("Ctrl+C in the Limits menu quits, and leaves the run paused for the stop", async () => {
		const io = fakeIo("running", undefined, Promise.resolve(undefined));
		const { reading } = await startReading(io);

		await press(io, "l");
		await close(io, reading);

		expect(io.commands.quit).toHaveBeenCalledWith({ reason: "Ctrl+C was pressed" });
		expect(io.commands.resume).not.toHaveBeenCalled();
		expect(io.showStatus).not.toHaveBeenCalled();
	});

	test("e walks the picker from the applied setup, whose status change prints the status lines", async () => {
		const io = fakeIo("idle");
		const { reading } = await startReading(io);

		await press(io, "e");
		await close(io, reading);

		expect(io.pickSetup).toHaveBeenCalledWith({ from: { mode: "api-key", provider: "openai", id: "model-a", effort: "" }, leave: "back" });
		expect(io.showStatus).not.toHaveBeenCalled();
	});

	test("e starts from the saved model with no model applied", async () => {
		const io = fakeIo("idle");
		const { reading } = await startReading(io);

		io.control.status = () => sessionStatus({ phase: "idle", model: undefined, mode: "end-turn-only" });
		await press(io, "e");
		await close(io, reading);

		expect(io.pickSetup).toHaveBeenCalledWith({ leave: "back" });
	});

	test("Back in the picker keeps the setup and prints the status lines", async () => {
		const io = fakeIo("idle");
		const { reading } = await startReading(io);

		vi.mocked(io.pickSetup).mockResolvedValue("cancelled");
		await press(io, "e");
		await close(io, reading);

		expect(io.showStatus).toHaveBeenCalledOnce();
		expect(io.commands.quit).not.toHaveBeenCalled();
	});

	test("Ctrl+C in the picker quits", async () => {
		const io = fakeIo("idle");
		const { reading } = await startReading(io);

		vi.mocked(io.pickSetup).mockResolvedValue("interrupted");
		await press(io, "e");
		await close(io, reading);

		expect(io.commands.quit).toHaveBeenCalledWith({ reason: "Ctrl+C was pressed" });
		expect(io.showStatus).not.toHaveBeenCalled();
	});

	test("reads no key while the picker asks, so the picker gets them", async () => {
		let picked: () => void = () => undefined;
		const io = fakeIo("idle");
		const { reading } = await startReading(io);

		vi.mocked(io.pickSetup).mockReturnValue(new Promise((resolve) => {
			picked = () => resolve("applied");
		}));
		await press(io, "e");
		await vi.waitFor(() => expect(io.pickSetup).toHaveBeenCalledOnce());

		expect(io.terminal.readers()).toBe(0);

		picked();
		await close(io, reading);
	});

	test("Enter prints the status lines", async () => {
		const io = fakeIo();
		const { reading } = await startReading(io);

		await press(io, "return");
		await close(io, reading);

		expect(io.commands.quit).not.toHaveBeenCalled();
		expect(io.showStatus).toHaveBeenCalledOnce();
	});

	test("Enter does nothing in the full screen, which draws the status on each change", async () => {
		const io = fakeIo();
		const { reading } = await startReading({ ...io, screen: "full" });

		await press(io, "return");
		await close(io, reading);

		expect(io.showStatus).not.toHaveBeenCalled();
	});

	test("Ctrl+C quits", async () => {
		const io = fakeIo();
		const { reading } = await startReading(io);

		await press(io, "c", true);
		await close(io, reading);

		expect(io.commands.quit).toHaveBeenCalledWith({ reason: "Ctrl+C was pressed" });
		expect(io.exitAtOnce).not.toHaveBeenCalled();
	});
});

describe("readConsoleKeys screens", () => {
	test("with no connection, asks the Main menu before any key, and reads keys once a connection is chosen, whose status change prints the status lines", async () => {
		const io = fakeIo("idle", undefined, undefined, undefined, { connection: "none" });
		const reading = readConsoleKeys(io);

		await close(io, reading);

		expect(io.askMainMenu).toHaveBeenCalledOnce();
		expect(io.pickSetup).not.toHaveBeenCalled();
		expect(io.showStatus).not.toHaveBeenCalled();
	});

	test.each([["Quit", "quit", "Quit was chosen on the Main menu"], ["Ctrl+C", "interrupted", "Ctrl+C was pressed"]] as const)("%s on the Main menu quits, and asks it no more", async (_key, outcome, reason) => {
		const io = fakeIo("idle", undefined, undefined, undefined, { connection: "none" });

		vi.mocked(io.askMainMenu).mockResolvedValue(outcome);

		const reading = readConsoleKeys(io);

		await close(io, reading);

		expect(io.commands.quit).toHaveBeenCalledExactlyOnceWith({ reason: reason });
		expect(io.askMainMenu).toHaveBeenCalledOnce();
	});

	test("asks no Main menu while the bridge quits, since no connection can be chosen", async () => {
		const io = fakeIo("idle", undefined, undefined, "quitting", { connection: "none" });
		const reading = readConsoleKeys(io);

		await close(io, reading);

		expect(io.askMainMenu).not.toHaveBeenCalled();
		expect(io.showStatus).toHaveBeenCalledOnce();
	});

	test("on MCP at launch, shows the Connection help once, then prints the status lines and reads keys", async () => {
		const io = fakeIo("idle", undefined, undefined, undefined, { connection: "mcp" });
		const { reading } = await startReading(io);

		await press(io, "x");
		await close(io, reading);

		expect(io.askConnectionHelp).toHaveBeenCalledOnce();
		expect(io.askMainMenu).not.toHaveBeenCalled();
		expect(io.pickSetup).not.toHaveBeenCalled();
	});

	test("shows the Connection help when the Main menu chooses MCP, whose status change prints the status lines", async () => {
		const io = fakeIo("idle", undefined, undefined, undefined, { connection: "none", chooses: "mcp" });
		const reading = readConsoleKeys(io);

		await close(io, reading);

		expect(io.askConnectionHelp).toHaveBeenCalledOnce();
		expect(vi.mocked(io.askConnectionHelp).mock.invocationCallOrder[0]).toBeGreaterThan(vi.mocked(io.askMainMenu).mock.invocationCallOrder[0]);
		expect(io.showStatus).not.toHaveBeenCalled();
	});

	test("Ctrl+C in the Connection help at launch quits", async () => {
		const io = fakeIo("idle", undefined, undefined, undefined, { connection: "mcp" });

		vi.mocked(io.askConnectionHelp).mockResolvedValue("interrupted");

		const reading = readConsoleKeys(io);

		await close(io, reading);

		expect(io.commands.quit).toHaveBeenCalledExactlyOnceWith({ reason: "Ctrl+C was pressed" });
		expect(io.askConnectionHelp).toHaveBeenCalledOnce();
	});

	test("shows no Connection help while the bridge quits on MCP", async () => {
		const io = fakeIo("idle", undefined, undefined, "quitting", { connection: "mcp" });
		const reading = readConsoleKeys(io);

		await close(io, reading);

		expect(io.askConnectionHelp).not.toHaveBeenCalled();
	});

	test("h shows the Connection help again with MCP, then prints the status lines, and Ctrl+C in it quits", async () => {
		const io = fakeIo("idle", undefined, undefined, undefined, { connection: "mcp" });
		const { reading } = await startReading(io);

		await press(io, "h");
		await vi.waitFor(() => expect(io.showStatus).toHaveBeenCalledOnce());
		vi.mocked(io.askConnectionHelp).mockResolvedValue("interrupted");
		await press(io, "h");
		await close(io, reading);

		expect(io.askConnectionHelp).toHaveBeenCalledTimes(3);
		expect(io.commands.quit).toHaveBeenCalledExactlyOnceWith({ reason: "Ctrl+C was pressed" });
		expect(io.showStatus).toHaveBeenCalledOnce();
	});

	test("Esc in the Connection help at launch returns to the Main menu, which asks again", async () => {
		const io = fakeIo("idle", undefined, undefined, undefined, { connection: "mcp" });

		vi.mocked(io.askConnectionHelp).mockResolvedValueOnce("back");

		const reading = readConsoleKeys(io);

		await close(io, reading);

		expect(io.commands["main-menu"]).toHaveBeenCalledOnce();
		expect(io.askMainMenu).toHaveBeenCalledOnce();
	});

	test("Esc in the Connection help after h goes back to the status lines, not the Main menu", async () => {
		const io = fakeIo("idle", undefined, undefined, undefined, { connection: "mcp" });
		const { reading } = await startReading(io);

		vi.mocked(io.askConnectionHelp).mockResolvedValue("back");
		await press(io, "h");
		await vi.waitFor(() => expect(io.showStatus).toHaveBeenCalledOnce());
		await close(io, reading);

		expect(io.commands["main-menu"]).not.toHaveBeenCalled();
		expect(io.askMainMenu).not.toHaveBeenCalled();
	});

	test.each(["agent", "mcp"] as const)("Esc while idle with the %s connection returns to the Main menu, which asks again", async (connection) => {
		const io = fakeIo("idle", undefined, undefined, undefined, { connection, chooses: connection });
		const { reading } = await startReading(io);

		await press(io, "escape");
		await vi.waitFor(() => expect(io.askMainMenu).toHaveBeenCalledOnce());
		await close(io, reading);

		expect(io.commands["main-menu"]).toHaveBeenCalledOnce();
	});

	test.each(["running", "paused"] as const)("Esc does nothing while a run is %s", async (phase) => {
		const io = fakeIo(phase);
		const { reading } = await startReading(io);

		await press(io, "escape");
		await close(io, reading);

		expect(io.commands["main-menu"]).not.toHaveBeenCalled();
	});

	test("h does nothing with the built-in agent", async () => {
		const io = fakeIo("idle");
		const { reading } = await startReading(io);

		await press(io, "h");
		await close(io, reading);

		expect(io.askConnectionHelp).not.toHaveBeenCalled();
	});

	test("with the built-in agent and no setup, waits for the saved setup, and walks no picker when it applied one", async () => {
		let applied: () => void = () => undefined;
		const io = fakeIo("idle", undefined, undefined, undefined, { setup: "none" });
		const status = io.control.status;

		io.savedSetup = new Promise((resolve) => {
			applied = () => {
				io.control.status = () => ({ ...status(), setup: "applied" });
				resolve();
			};
		});

		const reading = readConsoleKeys(io);

		await vi.waitFor(() => expect(io.terminal.readers()).toBe(0));
		applied();
		await close(io, reading);

		expect(io.pickSetup).not.toHaveBeenCalled();
	});

	test("with the built-in agent and no setup applied after the saved one, walks the picker from the saved model with Back", async () => {
		const io = fakeIo("idle", undefined, undefined, undefined, { setup: "none" });
		const reading = readConsoleKeys(io);

		await close(io, reading);

		expect(io.pickSetup).toHaveBeenCalledExactlyOnceWith({ leave: "back" });
		expect(io.showStatus).not.toHaveBeenCalled();
	});

	test("Back in the picker returns to the Main menu, which asks again", async () => {
		const io = fakeIo("idle", undefined, undefined, undefined, { setup: "none" });

		vi.mocked(io.pickSetup).mockResolvedValueOnce("cancelled");

		const reading = readConsoleKeys(io);

		await close(io, reading);

		expect(io.commands["main-menu"]).toHaveBeenCalledOnce();
		expect(io.askMainMenu).toHaveBeenCalledOnce();
		expect(io.pickSetup).toHaveBeenCalledTimes(2);
	});

	test("Ctrl+C in the picker of the built-in agent quits", async () => {
		const io = fakeIo("idle", undefined, undefined, undefined, { setup: "none" });

		vi.mocked(io.pickSetup).mockResolvedValue("interrupted");

		const reading = readConsoleKeys(io);

		await close(io, reading);

		expect(io.commands.quit).toHaveBeenCalledExactlyOnceWith({ reason: "Ctrl+C was pressed" });
		expect(io.pickSetup).toHaveBeenCalledOnce();
	});
});

describe("interrupt", () => {
	test("exits at once while a run stops", () => {
		const io = fakeIo("stopping");

		interrupt(io);

		expect(io.exitAtOnce).toHaveBeenCalledOnce();
		expect(io.commands.quit).not.toHaveBeenCalled();
	});
});
