// Connection help: docs/design/core/bridge-window/console/mcp-screens.md

import type { McpConfiguration } from "../../mcp/configuration.js";
import { type Key, type Render, type Terminal, readKeys, whileDrawn } from "../../model/menu.js";
import { type McpChoice, chosenIn, mcpStateNote } from "../views/mcp-choice.js";
import type { McpServerState } from "../mcp-server.js";
import type { Control } from "../control.js";

type McpRow = "fileType" | "shape";

export type ConnectionHelpOutcome = "done" | "back" | "interrupted";

const HINTS = {
	fileType: "Left and Right pick the file type, Enter when you're done, Esc to go back",
	fileTypeAndShape: "Left and Right pick the file type, Down the shape, Enter when you're done, Esc to go back",
	shape: "Left and Right pick the shape, Up the file type, Enter when you're done, Esc to go back",
};

function rowShown(configurations: McpConfiguration[], choice: McpChoice, row: McpRow): McpRow {
	return chosenIn(configurations, choice).configuration.shapes.length > 1 ? row : "fileType";
}

const marker = (shown: boolean): string => shown ? ">" : " ";

// The text comes last, so text selected in the terminal pastes as it is.
function mcpLines(server: McpServerState, choice: McpChoice, row: McpRow): string[] {
	if (server.state !== "serving") {
		return ["Connection help (Enter when you're done, Esc to go back)", mcpStateNote(server)];
	}

	const { configurations } = server;
	const { configuration, shape } = chosenIn(configurations, choice);
	const { shapes } = configuration;
	const shown = rowShown(configurations, choice, row);
	const types = configurations.map(({ fileType, label }) => fileType === configuration.fileType ? `[${label}]` : label).join("   ");
	const hint = shown === "shape" ? HINTS.shape : shapes.length > 1 ? HINTS.fileTypeAndShape : HINTS.fileType;
	const shapeRow = shapes.length > 1 ? [`${marker(shown === "shape")} Shape       ${shape.shape}   (${shapes.indexOf(shape) + 1} of ${shapes.length})`] : [];

	return [
		`Connection help (${hint})`,
		"Paste the text below into your MCP client's settings.",
		`${marker(shown === "fileType")} File type   ${types}`,
		...shapeRow,
		`Read by ${shape.clients.join(", ")}`,
		"",
		...shape.text.split("\n"),
	];
}

const stepped = (at: number, by: number, count: number): number => Math.min(Math.max(at + by, 0), count - 1);

function moveChoice(configurations: McpConfiguration[], choice: McpChoice, row: McpRow, by: number): void {
	const { configuration, shape } = chosenIn(configurations, choice);

	if (rowShown(configurations, choice, row) === "fileType") {
		choice.fileType = configurations[stepped(configurations.indexOf(configuration), by, configurations.length)].fileType;
	} else {
		const { shapes } = configuration;

		choice.shapes.set(configuration.fileType, shapes[stepped(shapes.indexOf(shape), by, shapes.length)].shape);
	}
}

const STEPS: Record<string, number> = { left: -1, right: 1 };

export function askConnectionHelp(terminal: Terminal, control: Pick<Control, "status" | "onStatus">, choice: McpChoice): Promise<ConnectionHelpOutcome> {
	return whileDrawn(terminal, async (draw) => {
		let row: McpRow = "fileType";
		const server = (): McpServerState => control.status().mcpServer;
		const render: Render = () => mcpLines(server(), choice, row);
		let drawn = JSON.stringify(server());

		draw(render);

		const stop = control.onStatus(({ mcpServer }) => {
			const next = JSON.stringify(mcpServer);

			if (next !== drawn) {
				drawn = next;
				draw(render);
			}
		});

		const onKey = (key: Key | undefined): ConnectionHelpOutcome | undefined => {
			const name = key?.name ?? "";
			const now = server();

			if (key?.ctrl === true && name === "c") {
				return "interrupted";
			}

			if (name === "return") {
				return "done";
			}

			if (name === "escape") {
				return "back";
			}

			if (now.state !== "serving") {
				return undefined;
			}

			if (Object.hasOwn(STEPS, name)) {
				moveChoice(now.configurations, choice, row, STEPS[name]);
			} else if (name === "down") {
				row = rowShown(now.configurations, choice, "shape");
			} else if (name === "up") {
				row = "fileType";
			} else {
				return undefined;
			}

			draw(render);

			return undefined;
		};

		try {
			return await readKeys(terminal, onKey) ?? "interrupted";
		} finally {
			stop();
		}
	});
}
