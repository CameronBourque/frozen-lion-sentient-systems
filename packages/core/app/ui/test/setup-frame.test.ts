// @vitest-environment happy-dom

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { setupFrame } from "../src/setup-frame.js";
import type { SidebarFrame } from "../src/sidebar.js";
import { sessionStatus } from "../../../bridge/test/control/session-status.js";

let frame: SidebarFrame;
let root: HTMLElement;
let openForm: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
	openForm = vi.fn<() => void>();
	frame = setupFrame(document, openForm);
	root = document.createElement("section");
	root.append(...frame.body);
});

const button = (): HTMLButtonElement => root.querySelector("button")!;

// The rows of the setup, or the sentence in their place.
const shown = (): string[] => [...root.querySelectorAll(".setup p, .setup dt")].map((part) => part.tagName === "DT" ? `${part.textContent}: ${part.nextElementSibling!.textContent}` : part.textContent);

const show = (changes: Partial<SessionStatus>): void => frame.setStatus(sessionStatus(changes));

describe("setupFrame", () => {
	test("says it isn't set up, with Set up off, until the first status", () => {
		expect(frame.title).toBe("Setup");
		expect(shown()).toEqual(["Not set up yet"]);
		expect(button().textContent).toBe("Set up");
		expect(button().disabled).toBe(true);
	});

	test("shows the applied model, its provider, its run mode, and its effort, with Edit", () => {
		show({ phase: "idle", mode: "subscription", model: { provider: "openai", id: "gpt-6.2-sol", effort: "low", priced: true } });

		expect(shown()).toEqual(["Model: gpt-6.2-sol", "Provider: openai", "Run mode: Subscription token", "Effort: low"]);
		expect(button().textContent).toBe("Edit");
	});

	test("says it isn't set up, with Set up, while no setup is applied", () => {
		show({ phase: "idle", setup: "none", mode: undefined, model: undefined });

		expect(shown()).toEqual(["Not set up yet"]);
		expect(button().textContent).toBe("Set up");
	});

	test("says the agents end each turn with no model", () => {
		show({ mode: "end-turn-only", model: undefined });

		expect(shown()).toEqual(["Agents end each turn with no model, because of --end-turn-only"]);
	});

	test("turns the button off with the setup action's reason", () => {
		show({ phase: "running" });

		expect(button().disabled).toBe(true);
		expect(button().title).toBe("A run plays");

		show({ phase: "idle", connection: "mcp" });

		expect(button().title).toBe("The MCP client plays the turns");
	});

	test("opens the setup form while the setup action acts", () => {
		show({ phase: "idle" });

		expect(button().disabled).toBe(false);
		expect(button().title).toBe("");

		button().click();

		expect(openForm).toHaveBeenCalledOnce();
	});

	test("writes text, not markup, so a model's id can't add elements", () => {
		show({ model: { provider: "openai", id: "<img src=x>", effort: "low", priced: true } });

		expect(shown()[0]).toBe("Model: <img src=x>");
		expect(root.querySelector("img")).toBeNull();
	});
});
