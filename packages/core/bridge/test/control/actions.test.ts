// Tests of the actions: docs/design/core/bridge-window/control/actions.md

import { describe, expect, test } from "vitest";
import { type Action, type ActionName, type Actions, actionsFor } from "../../src/control/actions.js";
import type { RunPhase } from "../../src/control/session-store.js";

const ACTS: Action = { acts: true };
const off = (reason: string): Action => ({ acts: false, reason });
const NAMES: ActionName[] = ["connect", "main-menu", "start", "stop", "pause", "resume", "limits", "use-config-value", "setup", "api-key", "sign-in", "keep-sign-in", "quit"];
const RUN_PLAYS = off("A run plays");

// Every action as the one given.
const allAs = (action: Action): Actions => Object.fromEntries(NAMES.map((name) => [name, action])) as Actions;

// A ready session with the built-in agent and a setup, in each phase.
const READY: Record<RunPhase, Actions> = {
	idle: { connect: ACTS, "main-menu": ACTS, start: ACTS, stop: off("No run plays"), pause: off("No run plays"), resume: off("No run plays"), limits: ACTS, "use-config-value": ACTS, setup: ACTS, "api-key": ACTS, "sign-in": ACTS, "keep-sign-in": ACTS, quit: ACTS },
	running: { connect: RUN_PLAYS, "main-menu": RUN_PLAYS, start: RUN_PLAYS, stop: ACTS, pause: ACTS, resume: off("The run isn't paused"), limits: ACTS, "use-config-value": ACTS, setup: RUN_PLAYS, "api-key": RUN_PLAYS, "sign-in": RUN_PLAYS, "keep-sign-in": ACTS, quit: ACTS },
	paused: { connect: RUN_PLAYS, "main-menu": RUN_PLAYS, start: RUN_PLAYS, stop: ACTS, pause: off("The run is paused"), resume: ACTS, limits: ACTS, "use-config-value": ACTS, setup: RUN_PLAYS, "api-key": RUN_PLAYS, "sign-in": RUN_PLAYS, "keep-sign-in": ACTS, quit: ACTS },
	stopping: { ...allAs(off("The run is stopping")), limits: ACTS, "use-config-value": ACTS, "keep-sign-in": ACTS, quit: ACTS },
};

const PHASES = Object.keys(READY) as RunPhase[];

describe("a ready session", () => {
	test.each(PHASES)("in the %s phase", (phase) => {
		expect(actionsFor({ session: "ready", connection: "agent", phase, setup: "applied", signIn: { state: "none" } })).toEqual(READY[phase]);
	});

	test("refuses a start with no setup, and acts as with one otherwise", () => {
		expect(actionsFor({ session: "ready", connection: "agent", phase: "idle", setup: "none", signIn: { state: "none" } })).toEqual({ ...READY.idle, start: off("No setup is applied") });
	});

	test.each(["running", "paused", "stopping"] as const)("in the %s phase with no setup acts as with one", (phase) => {
		expect(actionsFor({ session: "ready", connection: "agent", phase, setup: "none", signIn: { state: "none" } })).toEqual(READY[phase]);
	});

	test("refuses a start, a setup, a key, and a switch of the connection while a setup is checked", () => {
		const checking = off("A setup is being checked");

		expect(actionsFor({ session: "ready", connection: "agent", phase: "idle", setup: "checking", signIn: { state: "none" } })).toEqual({ ...READY.idle, connect: checking, "main-menu": checking, start: checking, setup: checking, "api-key": checking, "sign-in": checking });
	});

	test("refuses a setup, a key, a second sign-in, and a switch of the connection while a sign-in waits", () => {
		const waiting = off("A sign-in is waiting");

		expect(actionsFor({ session: "ready", connection: "agent", phase: "idle", setup: "applied", signIn: { state: "waiting" } })).toEqual({ ...READY.idle, connect: waiting, "main-menu": waiting, setup: waiting, "api-key": waiting, "sign-in": waiting });
	});

	test("refuses only a start at a session limit, with the limit's reason", () => {
		const reached = "The session played its turn count of 2";

		expect(actionsFor({ session: "ready", connection: "agent", phase: "idle", setup: "applied", signIn: { state: "none" }, reached })).toEqual({ ...READY.idle, start: off(reached) });
		expect(actionsFor({ session: "ready", connection: "agent", phase: "running", setup: "applied", signIn: { state: "none" }, reached })).toEqual(READY.running);
	});
});

describe("the connection", () => {
	const BUILT_IN = ["start", "limits", "use-config-value", "setup", "api-key", "sign-in"] as const;
	const without = (reason: string): Partial<Actions> => Object.fromEntries(BUILT_IN.map((name) => [name, off(reason)]));

	test("with none, acts only on a connect, the keep answer, and a quit", () => {
		const none = "No connection is chosen";

		expect(actionsFor({ session: "ready", connection: "none", phase: "idle", setup: "applied", signIn: { state: "none" } })).toEqual({ ...READY.idle, ...without(none), "main-menu": off(none) });
	});

	test("with MCP, refuses the built-in agent's calls, and switches back or to the Main menu", () => {
		expect(actionsFor({ session: "ready", connection: "mcp", phase: "idle", setup: "applied", signIn: { state: "none" } })).toEqual({ ...READY.idle, ...without("The MCP client plays the turns") });
	});

	test("with none, gives the session's reason before the connection's", () => {
		expect(actionsFor({ session: "launching", connection: "none", phase: "idle", setup: "none", signIn: { state: "none" } }).start).toEqual(off("The bridge is starting"));
	});
});

describe("a launching session", () => {
	test.each(PHASES)("in the %s phase acts only on the keep answer and a quit", (phase) => {
		expect(actionsFor({ session: "launching", connection: "agent", phase, setup: "none", signIn: { state: "none" } })).toEqual({ ...allAs(off("The bridge is starting")), "keep-sign-in": ACTS, quit: ACTS });
	});
});

describe("a quitting session", () => {
	test.each(PHASES)("in the %s phase acts on nothing", (phase) => {
		expect(actionsFor({ session: "quitting", connection: "agent", phase, setup: "checking", signIn: { state: "none" } })).toEqual(allAs(off("The bridge is quitting")));
	});
});
