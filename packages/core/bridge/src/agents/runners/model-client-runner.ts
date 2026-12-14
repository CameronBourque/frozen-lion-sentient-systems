// The runner for the API key and subscription token modes: the bridge's own
// tool loop, which calls the model through the model client.
// docs/design/agents/turn-loop/README.md#runners has the design.

import { setTimeout as sleep } from "node:timers/promises";
import type { ModelMessage, ToolModelMessage } from "ai";
import { callTool } from "../../mcp/in-process.js";
import { type ModelResult, type ModelTarget, type ToolCall, callModel, clause } from "../../model/client.js";
import { logModelCall } from "../../model/usage.js";
import { type AgentRunner, NUDGE, type TurnEnd, type TurnRun, afterCall, beforeStep, countNoToolCall, spendCall, startRun } from "./shared.js";

// The model call failure that stops the run: a plan's usage limit, which fails
// every call until the plan resets.
const RUN_FAILURE = "limit";

// The model call failure that is called again after a wait, and the first
// wait, which doubles each time: 30 seconds, 1 minute, 2 minutes, and on.
const PASSING = "passing";
const RETRY_WAIT_MS = 30_000;

// Each mode builds it with its own model.
export function modelClientRunner(target: ModelTarget): AgentRunner {
	return {
		runTurn: async (turn, signal) => await converse(startRun(turn, signal), target, [{ role: "user", content: turn.message }]),
	};
}

// Calls the model and runs its tool calls until end_turn goes through, or
// the turn reaches a limit. A reply with no tool call gets a nudge.
async function converse(run: TurnRun, target: ModelTarget, messages: ModelMessage[]): Promise<TurnEnd> {
	const { agent, signal } = run;
	// Every call of the agent's turns starts with its system prompt and tools,
	// and every call in a turn with its turn message too, so one key per agent
	// keeps them in one cache.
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

		logModelCall(run.context.logger, run.context.model, result.reply.usage);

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

// Calls the model again after a failure that may pass, such as an overloaded
// server, with a wait that doubles each time. The SDK's own retries cover only
// the start of a stream, and wait seconds, where an outage lasts minutes. The
// call fails once the next wait would end past the turn's time limit, so the
// turn stops instead of ending with force, and an abort ends the wait.
//
// The status names the wait from its start until the call answers or the
// retries end, so it shows through a pause and the call made again too.
// docs/design/core/bridge-window/control/session.md#model-link has the design.
async function callAgain(run: TurnRun, call: () => Promise<ModelResult>): Promise<ModelResult> {
	try {
		return await retryPassing(run, call);
	} finally {
		run.context.onModelWait?.(undefined);
	}
}

async function retryPassing(run: TurnRun, call: () => Promise<ModelResult>): Promise<ModelResult> {
	const { agent, context, signal, clock } = run;

	for (let waitMs = context.retryWaitMs ?? RETRY_WAIT_MS; ; waitMs *= 2) {
		const result = await call();

		if (result.ok || result.kind !== PASSING || signal.aborted || waitMs > clock.remainingMs()) {
			return result;
		}

		context.logger.warn("model_retry", `${clause(result.error)}. Player ${agent.playerID}'s turn calls it again in ${waitText(waitMs)}`, { player: agent.playerID, waitMs, failure: result.error });
		context.onModelWait?.({ reason: result.error, nextCall: new Date(context.now().getTime() + waitMs).toISOString() });

		try {
			await sleep(waitMs, undefined, { signal });
		} catch {
			return result;
		}

		// A pause during the wait holds the next call too. An abort in the
		// pause fails the call at once.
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

// Runs the calls in order, and stops at the first that ends the turn.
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

