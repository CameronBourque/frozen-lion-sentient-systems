// Tests for control/console/mcp-screen.ts: the lines the Connection help
// draws through a fake terminal, its keys, and its drawing again on a
// change of the MCP server's state.

import { describe, expect, test, vi } from "vitest";
import { askConnectionHelp } from "../../../src/control/console/mcp-screen.js";
import { type McpChoice, firstMcpChoice } from "../../../src/control/mcp-choice.js";
import type { McpServerState } from "../../../src/control/mcp-server.js";
import type { RunStatus } from "../../../src/control/runs.js";
import { mcpConfigurations } from "../../../src/mcp/configuration.js";
import { fakeTerminal } from "../../model/fake-terminal.js";
import { runStatus } from "../run-status.js";

const URL = "http://127.0.0.1:4320/mcp";
const SERVING: McpServerState = { state: "serving", url: URL, configurations: mcpConfigurations(URL) };

// The screen asked through a fake terminal, on a control whose MCP server is
// in the state given. serve calls the status listeners with a new state.
function screen(server: McpServerState = SERVING, choice: McpChoice = firstMcpChoice()) {
	const terminal = fakeTerminal();
	let state = server;
	const listeners = new Set<(status: RunStatus) => void>();
	const stop = vi.fn();
	const control = {
		status: () => runStatus({ connection: "mcp", mcpServer: state }),
		onStatus: (listener: (status: RunStatus) => void) => {
			listeners.add(listener);

			return () => {
				stop();
				listeners.delete(listener);
			};
		},
	};
	const asked = askConnectionHelp(terminal, control, choice);

	const serve = (next: McpServerState): void => {
		state = next;
		listeners.forEach((listener) => listener(control.status()));
	};

	// Each key waits for the screen to read it.
	const press = async (name: string, ctrl = false): Promise<void> => {
		await vi.waitFor(() => expect(terminal.readers()).toBe(1));
		terminal.press({ name, ctrl });
	};

	// The lines of the last drawing, which each draw writes after a clear.
	const shown = (): string[] => terminal.output.split("\x1b[0J").at(-1)?.trimEnd().split("\n") ?? [];

	const draws = (): number => terminal.output.split("\x1b[0J").length - 1;

	return { terminal, asked, serve, press, shown, draws, stop, choice };
}

describe("askConnectionHelp", () => {
	test("shows the file types, the shape, its clients, and its text with nothing before its lines, starting on JSON", async () => {
		const { asked, press, shown } = screen();

		await press("return");

		expect(await asked).toBe("done");
		expect(shown()).toEqual([
			"Connection help (Left and Right pick the file type, Down the shape, Enter when you're done, Esc to go back)",
			"Paste the text below into your MCP client's settings.",
			"> File type   [JSON]   TOML   YAML",
			"  Shape       mcpServers, type \"http\"   (1 of 7)",
			"Read by Claude Code, VS Code (Copilot agent), Cursor",
			"",
			...SERVING.configurations[0].shapes[0].text.split("\n"),
		]);
	});

	test("Left and Right pick the file type and stop at the ends, and a file type with one shape has no shape row", async () => {
		const { asked, press, shown } = screen();

		await press("left");
		expect(shown()[2]).toBe("> File type   [JSON]   TOML   YAML");

		await press("right");
		expect(shown().slice(0, 4)).toEqual([
			"Connection help (Left and Right pick the file type, Enter when you're done, Esc to go back)",
			"Paste the text below into your MCP client's settings.",
			"> File type   JSON   [TOML]   YAML",
			"Read by Codex CLI",
		]);

		await press("right");
		await press("right");
		expect(shown()[2]).toBe("> File type   JSON   TOML   [YAML]");

		await press("return");
		await asked;
	});

	test("Down moves to the shape row, where Left and Right pick the shape, and Up goes back, keeping each file type's shape", async () => {
		const { asked, press, shown, choice } = screen();

		await press("down");
		await press("right");
		expect(shown().slice(0, 5)).toEqual([
			"Connection help (Left and Right pick the shape, Up the file type, Enter when you're done, Esc to go back)",
			"Paste the text below into your MCP client's settings.",
			"  File type   [JSON]   TOML   YAML",
			"> Shape       mcpServers, serverUrl   (2 of 7)",
			"Read by Windsurf",
		]);

		await press("up");
		await press("right");
		await press("left");
		expect(shown()[3]).toBe("  Shape       mcpServers, serverUrl   (2 of 7)");

		await press("return");
		await asked;

		expect(choice.shapes.get("json")).toBe("mcpServers, serverUrl");
	});

	test("Down does nothing on a file type with one shape, so Right still picks the file type", async () => {
		const { asked, press, shown } = screen();

		await press("right");
		await press("down");
		await press("right");
		expect(shown()[2]).toBe("> File type   JSON   TOML   [YAML]");

		await press("return");
		await asked;
	});

	test("starts on the choice it was given, with the focus on the file type", async () => {
		const choice: McpChoice = { fileType: "yaml", shapes: new Map([["yaml", "extensions, type \"streamable_http\""]]) };
		const { asked, press, shown } = screen(SERVING, choice);

		await press("return");
		await asked;

		expect(shown().slice(2, 4)).toEqual([
			"> File type   JSON   TOML   [YAML]",
			"  Shape       extensions, type \"streamable_http\"   (2 of 2)",
		]);
	});

	test("shows the state's sentence until the server serves, and draws again only when the state changes", async () => {
		const { asked, press, shown, draws, serve, stop } = screen({ state: "starting" });

		expect(shown()).toEqual(["Connection help (Enter when you're done, Esc to go back)", "The MCP server is starting."]);

		await press("right");
		serve({ state: "starting" });
		expect(draws()).toBe(1);

		serve(SERVING);
		expect(draws()).toBe(2);
		expect(shown()[2]).toBe("> File type   [JSON]   TOML   YAML");

		await press("return");
		await asked;

		expect(stop).toHaveBeenCalledOnce();
	});

	test("ends as back on Esc", async () => {
		const { asked, press } = screen();

		await press("escape");

		expect(await asked).toBe("back");
	});

	test("says why a server failed", async () => {
		const { asked, press, shown } = screen({ state: "failed", reason: "Port 4320 is taken" });

		await press("return");
		await asked;

		expect(shown()[1]).toBe("The MCP server couldn't start: Port 4320 is taken. To try again, go back to the Main menu, then choose MCP.");
	});

	test("ends as interrupted on Ctrl+C, and when the input closes, and passes over other keys", async () => {
		const ctrlC = screen();
		const closed = screen();

		await ctrlC.press("x");
		ctrlC.terminal.input.emit("keypress", "1", undefined);
		await ctrlC.press("c", true);
		await vi.waitFor(() => expect(closed.terminal.readers()).toBe(1));
		closed.terminal.input.emit("end");

		expect(await ctrlC.asked).toBe("interrupted");
		expect(await closed.asked).toBe("interrupted");
		expect(ctrlC.draws()).toBe(1);
	});
});
