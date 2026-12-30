// Tests for control/views/status-summary.ts.

import { describe, expect, test } from "vitest";
import { linkText, summarize } from "../../../src/control/views/status-summary.js";
import { limitsWith, sessionStatus } from "../session-status.js";

describe("summarize", () => {
	test("names the model, the phase, and the turn", () => {
		const { agents, phase, turn } = summarize(sessionStatus());

		expect({ agents, phase, turn }).toEqual({ agents: "model-a", phase: "running", turn: 42 });
	});

	test("names agents that end each turn, or that can't play", () => {
		expect(summarize(sessionStatus({ mode: "end-turn-only", model: undefined })).agents).toBe("end turn only");
		expect(summarize(sessionStatus({ mode: undefined, model: undefined })).agents).toBe("no model");
	});

	test("gives the applied model with its provider, its run mode's label, and its effort", () => {
		expect(summarize(sessionStatus({ mode: "subscription", model: { provider: "openai", id: "model-a", effort: "low", priced: true } })).setup).toEqual({ kind: "model", id: "model-a", provider: "openai", runMode: "Subscription token", effort: "low" });
	});

	test("gives no setup until one is applied, and one that ends each turn", () => {
		expect(summarize(sessionStatus({ mode: undefined, model: undefined })).setup).toEqual({ kind: "none" });
		expect(summarize(sessionStatus({ model: undefined })).setup).toEqual({ kind: "none" });
		expect(summarize(sessionStatus({ mode: "end-turn-only", model: undefined })).setup).toEqual({ kind: "end-turn-only" });
	});

	test("shows a setup that is checked in place of the phase", () => {
		expect(summarize(sessionStatus({ phase: "idle", setup: "checking" })).phase).toBe("checking setup");
	});

	test("names the connection", () => {
		expect(summarize(sessionStatus({ connection: "mcp" })).connection).toBe("mcp");
	});

	test("lists no link while the game is connected and no model call waits", () => {
		expect(summarize(sessionStatus()).links).toEqual([]);
	});

	test("lists the game and then each agent whose model call waits, by its name or its player ID", () => {
		const modelWaits = [{ player: 1, playerName: "Dido", reason: "The openai model call failed: Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" }, { player: 3, playerName: undefined, reason: "The openai model call failed: Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" }];
		const [{ reason, nextCall }] = modelWaits;

		expect(summarize(sessionStatus({ game: "disconnected", modelWaits })).links).toEqual([
			{ link: "game" },
			{ link: "model", agent: "Dido", reason, nextCall, held: false },
			{ link: "model", agent: "Player 3", reason, nextCall, held: false },
		]);
	});

	test("says a pause holds each model call that waits", () => {
		const modelWaits = [{ player: 1, playerName: "Dido", reason: "The openai model call failed: Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" }, { player: 3, playerName: undefined, reason: "The openai model call failed: Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" }];

		expect(summarize(sessionStatus({ phase: "paused", modelWaits })).links).toMatchObject([{ agent: "Dido", held: true }, { agent: "Player 3", held: true }]);
	});

	test("leaves the turn out until a turn signal names one", () => {
		expect(summarize(sessionStatus({ turn: undefined })).turn).toBeUndefined();
	});

	test("gives the turns and the tokens with no limit, and no cost", () => {
		expect(summarize(sessionStatus({ limits: limitsWith({}, { turnsPerSession: 3, tokensPerSession: 41200 }) })).limits).toEqual([
			{ name: "turnsPerSession", played: 3, limit: undefined, reached: false },
			{ name: "tokensPerSession", played: 41200, limit: undefined, reached: false },
		]);
	});

	test("gives the cost once there is one", () => {
		expect(summarize(sessionStatus({ limits: limitsWith({}, { costPerSession: 0.38 }) })).limits[2]).toEqual({ name: "costPerSession", played: 0.38, limit: undefined, reached: false });
	});

	test("gives the cost when a cost limit is set, with nothing spent", () => {
		expect(summarize(sessionStatus({ limits: limitsWith({ costPerSession: 5 }) })).limits[2]).toEqual({ name: "costPerSession", played: 0, limit: 5, reached: false });
	});

	test("marks a limit the session reached", () => {
		const limits = limitsWith({ turnsPerSession: 8, tokensPerSession: 40000 }, { turnsPerSession: 8, tokensPerSession: 39999 });

		expect(summarize(sessionStatus({ limits })).limits.map(({ reached }) => reached)).toEqual([true, false]);
	});
});

describe("linkText", () => {
	const nextCall = "2026-12-07T12:00:30.000Z";
	const time = new Date(nextCall).toLocaleTimeString();

	test("says the game can't be reached", () => {
		expect(linkText({ link: "game" })).toBe("Can't reach the game. The bridge connects again once the game is running.");
	});

	test("gives the agent, its model call's reason, with one period, and the time of the next call", () => {
		expect(linkText({ link: "model", agent: "Dido", reason: "Overloaded.", nextCall, held: false })).toBe(`Dido: Overloaded. Calling again at ${time}.`);
		expect(linkText({ link: "model", agent: "Dido", reason: "Overloaded", nextCall, held: false })).toBe(`Dido: Overloaded. Calling again at ${time}.`);
	});

	test("says a paused call waits for Resume, with the time as the earliest", () => {
		expect(linkText({ link: "model", agent: "Dido", reason: "Overloaded.", nextCall, held: true })).toBe(`Dido: Overloaded. Calling again after Resume, at ${time} at the earliest.`);
	});
});
