// @vitest-environment happy-dom
// Tests for mcp-frame.ts, with the bridge's own configurations.

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { McpServerState } from "../../../bridge/src/control/mcp-server.js";
import { mcpConfigurations } from "../../../bridge/src/mcp/configuration.js";
import { mcpFrame } from "../src/mcp-frame.js";
import type { SidebarFrame } from "../src/sidebar.js";
import { runStatus } from "../../../bridge/test/control/run-status.js";

const URL = "http://127.0.0.1:4320/mcp";
const SERVING: McpServerState = { state: "serving", url: URL, configurations: mcpConfigurations(URL) };

let copy: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>;
let frame: SidebarFrame;
let root: HTMLElement;

beforeEach(() => {
	copy = vi.fn(() => Promise.resolve());
	frame = mcpFrame(document, copy);
	root = document.createElement("section");
	root.append(...frame.body);
	document.body.replaceChildren(root);
});

const show = (mcpServer: McpServerState): void => frame.setStatus(runStatus({ connection: "mcp", phase: "idle", mcpServer }));

const note = (): string => root.querySelector<HTMLElement>(".frame-note")!.textContent;

const tab = (label: string): HTMLButtonElement => [...root.querySelectorAll<HTMLButtonElement>(".tab")].find((each) => each.textContent === label)!;

const select = (): HTMLSelectElement | null => root.querySelector("select");

const text = (): string => root.querySelector(".mcp-text")!.textContent;

const clients = (): string => root.querySelector(".mcp-configuration .frame-note")!.textContent;

const button = (label: string): HTMLButtonElement => [...root.querySelectorAll("button")].find((each) => each.textContent === label)!;

describe("mcpFrame", () => {
	test("says the server is off, then starting, with no configuration", () => {
		expect(frame.title).toBe("MCP connection help");
		expect(note()).toBe("The MCP server is off.");

		show({ state: "starting" });

		expect(note()).toBe("The MCP server is starting.");
		expect(root.querySelector<HTMLElement>(".mcp-configuration")!.hidden).toBe(true);
	});

	test("says why the server failed, and how to try again", () => {
		show({ state: "failed", reason: "Port 4320 is taken" });

		expect(note()).toBe("The MCP server couldn't start: Port 4320 is taken. To try again, go back to the Main menu, then choose MCP.");
	});

	test("starts on JSON's first shape, with a list of its shapes and the clients that read it", () => {
		show(SERVING);

		expect([...root.querySelectorAll(".tab")].map((each) => `${each.textContent} ${each.getAttribute("aria-selected")}`)).toEqual(["JSON true", "TOML false", "YAML false"]);
		expect(select()!.value).toBe('mcpServers, type "http"');
		expect(clients()).toBe("Read by Claude Code, VS Code (Copilot agent), Cursor");
		expect(JSON.parse(text())).toEqual({ mcpServers: { "sentient-systems": { type: "http", url: URL } } });
	});

	test("shows a file type with one shape without a list, and keeps each file type's shape", () => {
		show(SERVING);
		select()!.value = "context_servers";
		select()!.dispatchEvent(new Event("change"));

		expect(clients()).toBe("Read by Zed");

		tab("TOML").click();

		expect(select()).toBeNull();
		expect(text()).toContain("[mcp_servers.sentient-systems]");
		expect(document.activeElement).toBe(tab("TOML"));

		tab("JSON").click();

		expect(select()!.value).toBe("context_servers");
	});

	test("keeps the choice and the drawn view across status events with the same configurations", () => {
		show(SERVING);
		tab("YAML").click();
		const shown = select();

		show({ ...SERVING, configurations: mcpConfigurations(URL) });

		expect(select()).toBe(shown);
		expect(tab("YAML").getAttribute("aria-selected")).toBe("true");
	});

	test("copies the shown text, and says whether it was copied", async () => {
		show(SERVING);
		tab("TOML").click();
		button("Copy").click();

		await vi.waitFor(() => expect(root.querySelector(".copied")!.textContent).toBe("Copied"));
		expect(copy).toHaveBeenCalledWith(text());

		copy.mockRejectedValueOnce(new Error("denied"));
		button("Copy").click();

		await vi.waitFor(() => expect(root.querySelector(".copied")!.textContent).toBe("Couldn't copy. Select the text and copy it."));
	});
});
