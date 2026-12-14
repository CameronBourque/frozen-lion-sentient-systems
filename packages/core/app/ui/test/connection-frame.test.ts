// @vitest-environment happy-dom
// Tests for connection-frame.ts.

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import type { BridgeRequest } from "../src/bridge.js";
import { connectionFrame } from "../src/connection-frame.js";
import type { SidebarFrame } from "../src/sidebar.js";
import { runStatus } from "../../../bridge/test/control/run-status.js";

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

const button = (): HTMLButtonElement => root.querySelector("button")!;

const refusal = (): string => root.querySelector(".refusal")!.textContent;

// The connection's name, and the button with the reason it is off.
const shown = (): string[] => [root.querySelector(".connection-name")!.textContent, button().disabled ? `${button().textContent} (off: ${button().title})` : button().textContent];

const show = (changes: Partial<RunStatus>): void => frame.setStatus(runStatus(changes));

describe("connectionFrame", () => {
	test("names no connection, with the button off, until a connection is chosen", () => {
		expect(frame.title).toBe("Connection");
		expect(shown()).toEqual(["None chosen", "Switch (off: )"]);

		show({ connection: "none", phase: "idle" });

		expect(shown()).toEqual(["None chosen", "Switch (off: )"]);
	});

	test("names the connection, with a switch to the other one", () => {
		show({ connection: "agent", phase: "idle" });

		expect(shown()).toEqual(["Built-in agent", "Switch to MCP"]);

		show({ connection: "mcp", phase: "idle" });

		expect(shown()).toEqual(["MCP", "Switch to the built-in agent"]);
	});

	test("turns the switch off with the connect action's reason while a run plays", () => {
		show({ connection: "agent", phase: "running" });

		expect(shown()).toEqual(["Built-in agent", "Switch to MCP (off: A run plays)"]);
	});

	test("posts the other connection", async () => {
		show({ connection: "mcp", phase: "idle" });
		button().click();

		await vi.waitFor(() => expect(request).toHaveBeenCalledWith("/connection", expect.objectContaining({ method: "POST", body: JSON.stringify({ kind: "agent" }) })));

		show({ connection: "agent", phase: "idle" });
		button().click();

		await vi.waitFor(() => expect(request).toHaveBeenLastCalledWith("/connection", expect.objectContaining({ body: JSON.stringify({ kind: "mcp" }) })));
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
