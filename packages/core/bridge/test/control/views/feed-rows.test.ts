import { describe, expect, test } from "vitest";
import { feedRow, feedTabs } from "../../../src/control/views/feed-rows.js";
import type { LogRecord } from "../../../src/log.js";

const TIME = "2026-12-11T15:04:05.000Z";
const CLOCK = new Date(TIME).toLocaleTimeString("en-US");

const action = (fields: Record<string, unknown>): LogRecord => ({ time: TIME, level: "decisions", event: "action", msg: "", tool: "end_turn", player: 0, reason: "Done", args: {}, ok: true, ...fields });

const note = (event: string, fields: Record<string, unknown>): LogRecord => ({ time: TIME, level: "decisions", event, msg: event, player: 0, ok: true, ...fields });

const DECISIONS = "Set logLevel to decisions or noisier in the config file to see them.";

describe("feedRow", () => {
	test("names an action's tool in words, or its order for a tool that takes many, with its local time", () => {
		expect(feedRow(action({ tool: "set_production", reason: "Campus first" }))).toEqual({ shape: "kind", time: CLOCK, agent: "Player 0", kind: "Set production", text: "Campus first" });
		expect(feedRow(action({ tool: "spy_mission", order: "SIPHON_FUNDS" }))).toMatchObject({ kind: "Siphon funds" });
	});

	test("names the agent of an action and a note, or gives its player ID for a record with no name", () => {
		expect(feedRow(action({ playerName: "Dido" }))).toMatchObject({ agent: "Dido" });
		expect(feedRow(note("plan", { plan: "Go.", playerName: "Ada" }))).toMatchObject({ agent: "Ada" });
		expect(feedRow(action({ player: 2 }))).toMatchObject({ agent: "Player 2" });
	});

	test("marks a failed action with its failure", () => {
		expect(feedRow(action({ ok: false, failure: "The tile is blocked" }))).toMatchObject({ failure: "Failed: The tile is blocked" });
		expect(feedRow(action({ ok: false }))).toMatchObject({ failure: "Failed: no reason given" });
	});

	test("gives each note its kind, text, and a decision's reason", () => {
		expect([
			note("plan", { plan: "Take the coast." }),
			note("journal", { entry: "Met Rome." }),
			note("decision", { decision: "Settle the coast.", reason: "Fish.", id: 1 }),
			note("decision", { decision: "Settle.", reason: "Fish." }),
			note("decision_result", { id: 1, result: "It grew." }),
		].map(feedRow)).toEqual([
			{ shape: "kind", time: CLOCK, agent: "Player 0", kind: "Plan", text: "Take the coast." },
			{ shape: "kind", time: CLOCK, agent: "Player 0", kind: "Journal", text: "Met Rome." },
			{ shape: "kind", time: CLOCK, agent: "Player 0", kind: "Decision 1", text: "Settle the coast.", detail: "Because: Fish." },
			{ shape: "kind", time: CLOCK, agent: "Player 0", kind: "Decision", text: "Settle.", detail: "Because: Fish." },
			{ shape: "kind", time: CLOCK, agent: "Player 0", kind: "Result of 1", text: "It grew." },
		]);
	});

	test("marks a note that wasn't saved", () => {
		expect(feedRow(note("plan", { plan: "Go.", ok: false, failure: "disk full" }))).toMatchObject({ failure: "Not saved: disk full" });
	});

	test("labels a log line's warning or error as the console does", () => {
		const line = (level: LogRecord["level"]): LogRecord => ({ time: TIME, level, event: "line", msg: "Turn 3" });

		expect(feedRow(line("info"))).toEqual({ shape: "log", time: CLOCK, level: "info", text: "Turn 3" });
		expect(feedRow(line("warn"))).toEqual({ shape: "log", time: CLOCK, level: "warn", label: "warning", text: "Turn 3" });
		expect(feedRow(line("error"))).toMatchObject({ label: "error" });
	});
});

describe("feedTabs", () => {
	test("names the lists in order, with none off before a status", () => {
		expect(feedTabs(undefined, "notes")).toEqual({
			tabs: [
				{ name: "actions", label: "Actions", off: false, reason: "" },
				{ name: "notes", label: "Notes", off: false, reason: "" },
				{ name: "logs", label: "Logs", off: false, reason: "" },
			],
			shown: "notes",
			note: "",
		});
	});

	test("turns off each list the log leaves out, and shows Logs in place of the chosen one", () => {
		const { tabs, shown, note: offNote } = feedTabs("info", "notes");

		expect(tabs.map(({ off }) => off)).toEqual([true, true, false]);
		expect(tabs[0].reason).toBe(`The log level is info, which leaves out agent actions. ${DECISIONS}`);
		expect(tabs[1].reason).toBe(`The log level is info, which leaves out the agent's notes. ${DECISIONS}`);
		expect(shown).toBe("logs");
		expect(offNote).toBe(`The log level is info, which leaves out agent actions and the agent's notes. ${DECISIONS}`);
	});

	test("never turns off Logs", () => {
		expect(feedTabs("error", "logs").tabs[2].off).toBe(false);
		expect(feedTabs("debug", "actions")).toMatchObject({ shown: "actions", note: "" });
	});
});
