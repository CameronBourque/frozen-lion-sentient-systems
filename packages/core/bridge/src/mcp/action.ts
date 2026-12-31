// Action tools: docs/design/core/mcp-server/tools.md

import type { CallToolResult, McpServer, ToolCallback } from "@modelcontextprotocol/server";
import { z } from "zod";
import { type ActionSpec, runAction } from "../actions/actions.js";
import { describeChanges, HOLDS_REQUEST, listenForDone, TOOK_REQUEST } from "../actions/changes.js";
import { logEvent } from "../log-events.js";
import type { ToolContext } from "./context.js";
import { errorResult, forPlayer, textResult } from "./results.js";

// One short sentence for the narrator panel.
const REASON_MAX_LENGTH = 200;

// docs/tech-debt/optional-reason.md would make it optional.
const REASON = z.string().min(1).max(REASON_MAX_LENGTH).describe(
	"One sentence, in your own voice, on why you take this action. The narrator panel shows it, and the log keeps it.",
);

// The reason comes first, so a model gives it before the action's fields.
export function registerAction(server: McpServer, { client, player, logger, claimSeat }: ToolContext, spec: ActionSpec): void {
	const { tool, description, input } = spec;
	const schema = z.object({ reason: REASON, ...input.shape });
	const handle = ({ reason, ...args }: z.infer<typeof schema>): Promise<CallToolResult> => forPlayer(client, player, async ({ playerID, name }) => {
		await claimSeat?.();

		const listener = listenForDone(client);

		try {
			const result = await runAction({ client, logger }, spec, playerID, args);

			logEvent(logger, "action", `${tool}: ${reason}`, {
				tool,
				player: playerID,
				playerName: name,
				reason,
				args,
				...(spec.order === undefined ? {} : { order: spec.order(args) }),
				ok: result.ok,
				...(result.ok ? {} : { failure: result.reason }),
			});

			if (!result.ok) {
				return errorResult(result.reason);
			}

			if (result.held) {
				return textResult(HOLDS_REQUEST);
			}

			return textResult(result.watch === undefined ? TOOK_REQUEST : await describeChanges(client, logger, { tool, player: playerID, watch: result.watch }, listener));
		} finally {
			listener.stop();
		}
	});

	// The SDK's callback type can't resolve for a generic Input.
	server.registerTool(tool, { description, inputSchema: schema }, handle as ToolCallback<typeof schema>);
}
