// @vitest-environment happy-dom

import { beforeEach, describe, expect, test } from "vitest";
import { showScreens } from "../src/screens.js";
import { sessionStatus } from "../../../bridge/test/control/session-status.js";

let menu: HTMLElement;
let run: HTMLElement;

beforeEach(() => {
	document.body.innerHTML = "<section><button>Built-in agent</button></section><div><button>Start</button></div>";
	menu = document.querySelector("section")!;
	run = document.querySelector("div")!;
});

const setScreens = () => showScreens({ none: menu, agent: run, mcp: run });

describe("showScreens", () => {
	test("hides every screen until the first status", () => {
		setScreens();

		expect([menu.hidden, run.hidden]).toEqual([true, true]);
	});

	test("shows the Main menu with no connection, and the run's screen with one", () => {
		const update = setScreens();

		update(sessionStatus({ connection: "none" }));

		expect([menu.hidden, run.hidden]).toEqual([false, true]);

		update(sessionStatus({ connection: "mcp" }));

		expect([menu.hidden, run.hidden]).toEqual([true, false]);

		update(sessionStatus({ connection: "agent" }));

		expect([menu.hidden, run.hidden]).toEqual([true, false]);
	});

	test("moves the focus to the screen that shows, when the one that hides held it", () => {
		const update = setScreens();

		update(sessionStatus({ connection: "none" }));
		menu.querySelector("button")!.focus();
		update(sessionStatus({ connection: "agent" }));

		expect(document.activeElement).toBe(run);
	});

	test("leaves the focus where it is when no screen held it, or the screen stays", () => {
		const update = setScreens();
		const outside = document.createElement("button");

		document.body.append(outside);
		update(sessionStatus({ connection: "agent" }));
		run.querySelector("button")!.focus();
		update(sessionStatus({ connection: "mcp" }));

		expect(document.activeElement).toBe(run.querySelector("button"));

		outside.focus();
		update(sessionStatus({ connection: "none" }));

		expect(document.activeElement).toBe(outside);
	});
});
