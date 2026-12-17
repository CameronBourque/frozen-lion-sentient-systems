// Action tools: docs/design/core/mcp-server/tools.md

import type { CallToolResult, McpServer, ToolCallback } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { ActionResult } from "../actions/actions.js";
import { describeChanges, listenForDone, TOOK_REQUEST } from "../actions/changes.js";
import { logEvent } from "../log-events.js";
import type { Position } from "../schemas.js";
import type { ToolContext } from "./context.js";
import { errorResult, forPlayer, textResult } from "./results.js";

// One short sentence for the narrator panel.
const REASON_MAX_LENGTH = 200;

// docs/tech-debt/optional-reason.md would make it optional.
const REASON = z.string().min(1).max(REASON_MAX_LENGTH).describe(
	"One sentence, in your own voice, on why you take this action. The narrator panel shows it, and the log keeps it.",
);

// A failure when only one of x and y is given.
export function optionalTile(x: number | undefined, y: number | undefined): { tile?: Position } | { ok: false; reason: string } {
	if (x === undefined || y === undefined) {
		return x === y ? {} : { ok: false, reason: "Give both x and y, or neither." };
	}

	return { tile: { x, y } };
}

// The reason comes first, so a model gives it before the action's fields.
export function registerAction<Input extends z.ZodObject>(
	server: McpServer,
	{ client, player, logger }: ToolContext,
	name: string,
	description: string,
	inputSchema: Input,
	run: (playerID: number, args: z.infer<Input>) => Promise<ActionResult>,
	order?: (args: z.infer<Input>) => string,
): void {
	const schema = z.object({ reason: REASON, ...inputSchema.shape });
	const handle = ({ reason, ...args }: z.infer<typeof schema>): Promise<CallToolResult> => forPlayer(client, player, async (playerID) => {
		const listener = listenForDone(client);

		try {
			const result = await run(playerID, args as z.infer<Input>);

			logEvent(logger, "action", `${name}: ${reason}`, {
				tool: name,
				player: playerID,
				reason,
				args,
				...(order === undefined ? {} : { order: order(args as z.infer<Input>) }),
				ok: result.ok,
				...(result.ok ? {} : { failure: result.reason }),
			});

			if (!result.ok) {
				return errorResult(result.reason);
			}

			return textResult(result.watch === undefined ? TOOK_REQUEST : await describeChanges(client, logger, name, result.watch, listener));
		} finally {
			listener.stop();
		}
	});

	// The SDK's callback type can't resolve for a generic Input.
	server.registerTool(name, { description, inputSchema: schema }, handle as ToolCallback<typeof schema>);
}
