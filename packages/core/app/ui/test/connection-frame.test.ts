// @vitest-environment happy-dom

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import type { BridgeRequest } from "../src/bridge.js";
import { connectionFrame } from "../src/connection-frame.js";
import type { SidebarFrame } from "../src/sidebar.js";
import { sessionStatus } from "../../../bridge/test/control/session-status.js";

// A request function that answers each call with the response.
const answering = (response: () => Response) => vi.fn<BridgeRequest>(() => Promise.resolve(response()));

let request: ReturnType<typeof answering>;
let frame: SidebarFrame;
let root: HTMLElement;

function draw(response: () => Response = () => new Response("{}")): void {
	request = answering(response);
	frame = connectionFrame(document, request);
	root = document.createElement("section");
	root.append(...frame.body);
}

beforeEach(() => draw());

const buttons = (): HTMLButtonElement[] => [...root.querySelectorAll("button")];

const button = (): HTMLButtonElement => buttons()[0];

const mainMenu = (): HTMLButtonElement => buttons()[1];

const refusal = (): string => root.querySelector(".refusal")!.textContent;

// The connection's name, and each button with the reason it is off.
const shown = (): string[] => [root.querySelector(".connection-name")!.textContent, ...buttons().map((shownButton) => (shownButton.disabled ? `${shownButton.textContent} (off: ${shownButton.title})` : shownButton.textContent))];

const show = (changes: Partial<SessionStatus>): void => frame.setStatus(sessionStatus(changes));

describe("connectionFrame", () => {
	test("names no connection, with the button off, until a connection is chosen", () => {
		expect(frame.title).toBe("Connection");
		expect(shown()).toEqual(["None chosen", "Switch (off: )", "Main menu (off: )"]);

		show({ connection: "none", phase: "idle" });

		expect(shown()).toEqual(["None chosen", "Switch (off: )", "Main menu (off: )"]);
	});

	test("names the connection, with a switch to the other one", () => {
		show({ connection: "agent", phase: "idle" });

		expect(shown()).toEqual(["Built-in agent", "Switch to MCP", "Main menu"]);

		show({ connection: "mcp", phase: "idle" });

		expect(shown()).toEqual(["MCP", "Switch to the built-in agent", "Main menu"]);
	});

	test("turns both buttons off with their action's reason while a run plays", () => {
		show({ connection: "agent", phase: "running" });

		expect(shown()).toEqual(["Built-in agent", "Switch to MCP (off: A run plays)", "Main menu (off: A run plays)"]);
	});

	test.each(["agent", "mcp"] as const)("goes back to the Main menu from %s", async (connection) => {
		show({ connection, phase: "idle" });
		mainMenu().click();

		await vi.waitFor(() => expect(request).toHaveBeenCalledWith("/main-menu", expect.objectContaining({ method: "POST", body: "{}" })));
		expect(refusal()).toBe("");
	});

	test("shows the errors of a refused return to the Main menu", async () => {
		draw(() => Response.json({ errors: ["A setup is being checked"] }, { status: 400 }));
		show({ connection: "mcp", phase: "idle" });
		mainMenu().click();

		await vi.waitFor(() => expect(refusal()).toBe("A setup is being checked"));
	});

	test("posts the other connection", async () => {
		show({ connection: "mcp", phase: "idle" });
		button().click();

		await vi.waitFor(() => expect(request).toHaveBeenCalledWith("/connect", expect.objectContaining({ method: "POST", body: JSON.stringify({ kind: "agent" }) })));

		show({ connection: "agent", phase: "idle" });
		button().click();

		await vi.waitFor(() => expect(request).toHaveBeenLastCalledWith("/connect", expect.objectContaining({ body: JSON.stringify({ kind: "mcp" }) })));
		expect(refusal()).toBe("");
	});

	test("shows the errors of a refused switch until the next status", async () => {
		draw(() => Response.json({ errors: ["A sign-in waits"] }, { status: 400 }));
		show({ connection: "agent", phase: "idle" });
		button().click();

		await vi.waitFor(() => expect(refusal()).toBe("A sign-in waits"));

		show({ connection: "agent", phase: "idle" });

		expect(refusal()).toBe("");
	});
});
