// Model client runner: docs/design/agents/turn-loop/README.md#runners

import { setTimeout as sleep } from "node:timers/promises";
import type { ModelMessage, ToolModelMessage } from "ai";
import { callTool } from "../../mcp/in-process.js";
import { type ModelResult, type ModelTarget, type ToolCall, callModel, clause } from "../../model/client.js";
import { logModelCall } from "../../model/usage.js";
import { type AgentRunner, NUDGE, type TurnEnd, type TurnRun, afterCall, beforeStep, countNoToolCall, spendCall, startRun } from "./shared.js";

// A plan's usage limit fails every call until the plan resets.
const RUN_FAILURE = "limit";

const PASSING = "passing";
const RETRY_WAIT_MS = 30_000;

export function modelClientRunner(target: ModelTarget): AgentRunner {
	return {
		runTurn: async (turn, signal) => await converse(startRun(turn, signal), target, [{ role: "user", content: turn.message }]),
	};
}

async function converse(run: TurnRun, target: ModelTarget, messages: ModelMessage[]): Promise<TurnEnd> {
	const { agent, signal } = run;
	// One key per agent, since its calls share the system prompt and tools.
	const cacheKey = `player-${agent.playerID}`;

	for (;;) {
		const held = await beforeStep(run);

		if (held !== undefined) {
			return held;
		}

		const result = await callAgain(run, () => callModel(target, { system: agent.system, messages, tools: agent.definitions, signal, cacheKey }));

		// An aborted call fails, and that failure isn't the model's.
		if (signal.aborted) {
			return { aborted: true };
		}

		if (!result.ok) {
			return { failed: result.error, stopRun: result.kind === RUN_FAILURE };
		}

		logModelCall(run.context.logger, run.context.model, result.reply.usage, agent.playerID);

		const spent = spendCall(run, result.reply.usage);

		if (spent !== undefined) {
			return spent;
		}

		messages.push(...result.reply.messages);

		if (result.reply.toolCalls.length === 0) {
			const limit = countNoToolCall(run);

			if (limit !== undefined) {
				return limit;
			}

			messages.push({ role: "user", content: NUDGE });
			continue;
		}

		const ran = await runCalls(run, result.reply.toolCalls);

		if (!("role" in ran)) {
			return ran;
		}

		messages.push(ran);
	}
}

// Retries: docs/design/agents/turn-loop/failure-handling.md
async function callAgain(run: TurnRun, call: () => Promise<ModelResult>): Promise<ModelResult> {
	try {
		return await retryPassing(run, call);
	} finally {
		run.context.onModelWait?.(run.agent.playerID, undefined);
	}
}

async function retryPassing(run: TurnRun, call: () => Promise<ModelResult>): Promise<ModelResult> {
	const { agent, context, signal, clock } = run;
	const player = await agent.toolContext.player();
	const playerName = player.ok ? player.name : undefined;

	for (let waitMs = context.retryWaitMs ?? RETRY_WAIT_MS; ; waitMs *= 2) {
		const result = await call();

		if (result.ok || result.kind !== PASSING || signal.aborted || waitMs > clock.remainingMs()) {
			return result;
		}

		context.logger.warn("model_retry", `${clause(result.error)}. Player ${agent.playerID}'s turn calls it again in ${waitText(waitMs)}`, { player: agent.playerID, waitMs, failure: result.error });
		context.onModelWait?.(agent.playerID, { player: agent.playerID, playerName, reason: result.error, nextCall: new Date(context.now().getTime() + waitMs).toISOString() });

		try {
			await sleep(waitMs, undefined, { signal });
		} catch {
			return result;
		}

		// An abort in the pause fails the call at once.
		await context.pause.wait(signal);
	}
}

function waitText(waitMs: number): string {
	const seconds = Math.round(waitMs / 1000);

	if (seconds < 60) {
		return `${seconds} seconds`;
	}

	const minutes = Math.round(seconds / 60);

	return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}

async function runCalls(run: TurnRun, calls: ToolCall[]): Promise<TurnEnd | ToolModelMessage> {
	const message: ToolModelMessage = { role: "tool", content: [] };

	for (const call of calls) {
		const aborted = await beforeStep(run);

		if (aborted !== undefined) {
			return aborted;
		}

		const output = await callTool(run.agent.tools, call.name, call.input);
		const end = await afterCall(run, call.name, call.input, output);

		if (end !== undefined) {
			return end;
		}

		message.content.push({
			type: "tool-result",
			toolCallId: call.id,
			toolName: call.name,
			output: { type: output.isError ? "error-text" : "text", value: output.text },
		});
	}

	return message;
}

