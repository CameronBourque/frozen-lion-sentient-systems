// Action tools: docs/design/core/mcp-server/tools.md

import type { CallToolResult, McpServer, ToolCallback } from "@modelcontextprotocol/server";
import { z } from "zod";
import { type ActionResult, type ActionSpec, action, runAction } from "../actions/actions.js";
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

type Run<Input extends z.ZodObject> = (playerID: number, args: z.infer<Input>) => Promise<ActionResult>;

type Positional<Input extends z.ZodObject> = [name: string, description: string, input: Input, run: Run<Input>, order?: (args: z.infer<Input>) => string];

// docs/tech-debt/action-specs.md: a tool not yet declared as a spec.
export function registerAction<Input extends z.ZodObject>(server: McpServer, context: ToolContext, ...declared: Positional<Input>): void;
export function registerAction(server: McpServer, context: ToolContext, spec: ActionSpec): void;

export function registerAction(server: McpServer, context: ToolContext, ...declared: [ActionSpec] | Positional<z.ZodObject>): void {
	if (declared.length === 1) {
		registerSpec(server, context, declared[0]);

		return;
	}

	const [tool, description, input, run, order] = declared;

	registerSpec(server, context, action({ tool, description, input, run: (_client, playerID, args) => run(playerID, args), ...(order === undefined ? {} : { order }) }));
}

// The reason comes first, so a model gives it before the action's fields.
function registerSpec(server: McpServer, { client, player, logger }: ToolContext, spec: ActionSpec): void {
	const { tool, description, input } = spec;
	const schema = z.object({ reason: REASON, ...input.shape });
	const handle = ({ reason, ...args }: z.infer<typeof schema>): Promise<CallToolResult> => forPlayer(client, player, async (playerID) => {
		const listener = listenForDone(client);

		try {
			const result = await runAction(client, spec, playerID, args);

			logEvent(logger, "action", `${tool}: ${reason}`, {
				tool,
				player: playerID,
				reason,
				args,
				...(spec.order === undefined ? {} : { order: spec.order(args) }),
				ok: result.ok,
				...(result.ok ? {} : { failure: result.reason }),
			});

			if (!result.ok) {
				return errorResult(result.reason);
			}

			return textResult(result.watch === undefined ? TOOK_REQUEST : await describeChanges(client, logger, tool, result.watch, listener));
		} finally {
			listener.stop();
		}
	});

	// The SDK's callback type can't resolve for a generic Input.
	server.registerTool(tool, { description, inputSchema: schema }, handle as ToolCallback<typeof schema>);
}
