// The console's Connection help: the MCP configuration's file type and shape
// rows, the clients that read the shape, and its text, asked until Enter.
// docs/design/core/bridge-window/console/mcp-screens.md has the design.

import type { McpConfiguration } from "../../mcp/configuration.js";
import { type Key, type Render, type Terminal, readKeys, whileDrawn } from "../../model/menu.js";
import { type McpChoice, chosenIn, mcpStateNote } from "../mcp-choice.js";
import type { McpServerState } from "../mcp-server.js";
import type { Control } from "../runs.js";

// The row that Left and Right change.
type McpRow = "fileType" | "shape";

// How the screen ended: Enter, once the user is done, Esc, or Ctrl+C.
export type ConnectionHelpOutcome = "done" | "back" | "interrupted";

// The keys that act on each row, for the heading.
const HINTS = {
	fileType: "Left and Right pick the file type, Enter when you're done, Esc to go back",
	fileTypeAndShape: "Left and Right pick the file type, Down the shape, Enter when you're done, Esc to go back",
	shape: "Left and Right pick the shape, Up the file type, Enter when you're done, Esc to go back",
};

// The shape row shows only for a file type with more than one shape, so the
// row that acts falls back to the file type's.
function rowShown(configurations: McpConfiguration[], choice: McpChoice, row: McpRow): McpRow {
	return chosenIn(configurations, choice).configuration.shapes.length > 1 ? row : "fileType";
}

const marker = (shown: boolean): string => shown ? ">" : " ";

// The text's lines come last, with nothing before them, so text selected in
// the terminal pastes as it is.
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

// The place one step from at, stopped at the first and the last.
const stepped = (at: number, by: number, count: number): number => Math.min(Math.max(at + by, 0), count - 1);

// Moves the choice on the row shown by one, to the left or the right.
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

// Shows the configuration until Enter, and draws it again on each change of
// the MCP server's state, so the text shows once the server serves. The choice
// is the console's, kept between opens, and each open starts on the file
// type's row. Ctrl+C, or an input that closes, ends it as interrupted.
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
