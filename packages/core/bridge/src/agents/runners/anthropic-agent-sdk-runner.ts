// Agent SDK runner: docs/design/core/run-modes/anthropic-agent-sdk-runner.md

import fs from "node:fs";
import path from "node:path";
import type { ApiKeySource, EffortLevel, HookCallback, HookInput, HookJSONOutput, Options, PostToolUseFailureHookInput, PostToolUseHookInput, PreToolUseHookInput, SDKAssistantMessage, SDKMessage, SDKResultMessage, SDKSystemMessage, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import { query as sdkQuery } from "@anthropic-ai/claude-agent-sdk";
import type { ModelSetting } from "../../config.js";
import { startMcpHttp } from "../../mcp/http.js";
import type { ToolOutput } from "../../mcp/in-process.js";
import type { Usage } from "../../model/client.js";
import { logModelCall } from "../../model/usage.js";
import { SERVER_NAME } from "../../mcp/server.js";
import { type AgentRunner, NUDGE, type TurnEnd, type TurnRun, afterCall, beforeStep, countNoToolCall, spendCall, startRun } from "./shared.js";

export type QueryFunction = (params: { prompt: AsyncIterable<SDKUserMessage>; options: Options }) => AsyncIterable<SDKMessage>;

// env holds only the sign-in the user picked.
export type AgentSdkModel = Pick<ModelSetting, "id" | "effort"> & { env: Options["env"] };

const TOOL_PREFIX = `mcp__${SERVER_NAME}__`;

const OUTSIDE_TOOL = "Only the game's tools are allowed.";

const NO_END_TURN = "The model stopped without calling end_turn";

// How long to read on after a hook stops the run, for the last result.
const RESULT_WAIT_MS = 5000;

// A day, since the SDK lets a call go ahead once a hook times out.
const PAUSE_HOOK_SECONDS = 24 * 60 * 60;

const NO_EFFORT = new Set<AgentSdkModel["effort"]>(["", "provider-default"]);

interface Prompt {
	messages: AsyncIterable<SDKUserMessage>;
	send: (text: string) => void;
	close: () => void;
}

// The round holds the usage since the last result, which has its output.
interface SdkRun {
	run: TurnRun;
	prompt: Prompt;
	end?: TurnEnd;
	stopped?: boolean;
	waitForResult: () => void;
	counted: Set<string>;
	round: Usage;
	outputTokens: number;
}

type HookOutcome = Promise<HookJSONOutput>;

const STOP: HookJSONOutput = { continue: false };

const GO_ON: HookJSONOutput = {};

export function anthropicAgentSdkRunner(model: AgentSdkModel, query: QueryFunction = sdkQuery, resultWaitMs = RESULT_WAIT_MS): AgentRunner {
	return {
		runTurn: async (turn, signal) => {
			const sdkRun: SdkRun = { run: startRun(turn, signal), prompt: prompt(turn.message), waitForResult: () => undefined, counted: new Set(), round: noUsage(), outputTokens: 0 };

			return await runQuery(query, model, sdkRun, resultWaitMs);
		},
	};
}

// A free port each turn, closed after, so none stays open between turns.
async function runQuery(query: QueryFunction, model: AgentSdkModel, sdkRun: SdkRun, resultWaitMs: number): Promise<TurnEnd> {
	const { agent, signal } = sdkRun.run;
	const served = await startMcpHttp(0, agent.toolContext);

	if (!served.ok) {
		return { failed: `The game's tools couldn't be served to the Agent SDK: ${served.reason}`, stopRun: false };
	}

	const { http } = served;

	const abortController = new AbortController();
	const abort = (): void => abortController.abort();

	// The signal may abort while the tools start, before the listener.
	signal.addEventListener("abort", abort, { once: true });

	if (signal.aborted) {
		abort();
	}

	let wait: NodeJS.Timeout | undefined;

	sdkRun.waitForResult = () => {
		wait ??= setTimeout(abort, resultWaitMs);
	};

	try {
		const cwd = await agent.memory.use(agent.playerID, makeMemoryRoot);

		return await readMessages(query({ prompt: sdkRun.prompt.messages, options: queryOptions(sdkRun, model, { url: http.url, cwd, abortController }) }), sdkRun);
	} catch (error) {
		return signal.aborted ? { aborted: true } : { failed: `The Agent SDK failed: ${String(error)}`, stopRun: false };
	} finally {
		clearTimeout(wait);
		signal.removeEventListener("abort", abort);
		sdkRun.prompt.close();
		abortController.abort();
		await http.close();
	}
}

// Windows can't replace an agent's own folder while the SDK runs in it.
function makeMemoryRoot(agentFolder: string): string {
	const root = path.dirname(agentFolder);

	fs.mkdirSync(root, { recursive: true });

	return root;
}

interface QueryPlace {
	url: string;
	cwd: string;
	abortController: AbortController;
}

// Parity: docs/design/core/run-modes/runners.md#parity-check
function queryOptions(sdkRun: SdkRun, { id, effort, env }: AgentSdkModel, { url, cwd, abortController }: QueryPlace): Options {
	const { agent } = sdkRun.run;

	return {
		systemPrompt: agent.system,
		tools: [],
		mcpServers: { [SERVER_NAME]: { type: "http", url } },
		strictMcpConfig: true,
		settingSources: [],
		cwd,
		persistSession: false,
		permissionMode: "dontAsk",
		env,
		abortController,
		hooks: {
			PreToolUse: [{ hooks: [hook(sdkRun, beforeHook)], timeout: PAUSE_HOOK_SECONDS }],
			PostToolUse: [{ hooks: [hook(sdkRun, afterHook)] }],
			PostToolUseFailure: [{ hooks: [hook(sdkRun, afterFailureHook)] }],
		},
		...(id === "" ? {} : { model: id }),
		// The picker offers only the efforts the model takes.
		...(NO_EFFORT.has(effort) ? {} : { effort: effort as EffortLevel }),
	};
}

// Each hook is registered for one event, so its input is that event's.
function hook<Input extends HookInput>(sdkRun: SdkRun, handle: (sdkRun: SdkRun, input: Input) => HookOutcome): HookCallback {
	return (input) => handle(sdkRun, input as Input);
}

// After a hook stops the run, read on to the last result for its output.
async function readMessages(messages: AsyncIterable<SDKMessage>, sdkRun: SdkRun): Promise<TurnEnd> {
	try {
		for await (const message of messages) {
			if (sdkRun.end === undefined) {
				sdkRun.end = readMessage(sdkRun, message);
			} else if (message.type === "result") {
				countRound(sdkRun, message);
			}

			if (sdkRun.end !== undefined && (sdkRun.stopped !== true || message.type === "result")) {
				break;
			}
		}
	} catch (error) {
		// An abort after the end leaves the end as it was.
		if (sdkRun.end === undefined) {
			throw error;
		}
	}

	return sdkRun.end ?? (sdkRun.run.signal.aborted ? { aborted: true } : { failed: NO_END_TURN, stopRun: false });
}

function readMessage(sdkRun: SdkRun, message: SDKMessage): TurnEnd | undefined {
	if (message.type === "system" && message.subtype === "init") {
		logSession(sdkRun, message);

		return undefined;
	}

	if (message.type === "assistant") {
		return countCall(sdkRun, message);
	}

	if (message.type !== "result") {
		return undefined;
	}

	const counted = countRound(sdkRun, message);

	if (message.subtype !== "success") {
		return { failed: `The Agent SDK stopped: ${message.errors.join("; ")}`, stopRun: false };
	}

	const end = counted ?? countNoToolCall(sdkRun.run);

	if (end === undefined) {
		sdkRun.prompt.send(NUDGE);
	}

	return end;
}

// The first message shows the pick and the options took.
function logSession({ run }: SdkRun, message: SDKSystemMessage): void {
	const { model, tools } = message;
	const builtIn = tools.filter((tool) => !tool.startsWith(TOOL_PREFIX));
	const signIn = signInName(message.apiKeySource);

	run.context.logger.debug("sdk_session", `The Agent SDK signed in with ${signIn} on ${model}, with ${tools.length} tools, ${builtIn.length} of them built in`, { player: run.agent.playerID, signIn, model, builtIn });
}

// A scanner reads any field named for a key as a secret, so log our words.
function signInName(source: ApiKeySource): string {
	if (source === "ANTHROPIC_API_KEY") {
		return "api-key";
	}

	// No bridge sign-in gives the others, since the SDK loads no settings.
	return source === "none" || source === "oauth" ? "plan" : "other";
}

// The SDK may send one call in several messages.
function countCall(sdkRun: SdkRun, { message }: SDKAssistantMessage): TurnEnd | undefined {
	if (sdkRun.counted.has(message.id)) {
		return undefined;
	}

	sdkRun.counted.add(message.id);

	const cacheReadTokens = message.usage.cache_read_input_tokens ?? 0;
	const cacheWriteTokens = message.usage.cache_creation_input_tokens ?? 0;
	// The bridge counts every input token, and Anthropic only the uncached.
	const usage: Usage = { inputTokens: message.usage.input_tokens + cacheReadTokens + cacheWriteTokens, cacheReadTokens, cacheWriteTokens, outputTokens: 0 };

	addUsage(sdkRun.round, usage);

	return spendCall(sdkRun.run, usage);
}

// The result's output is the session's total, so take the difference.
function countRound(sdkRun: SdkRun, { usage }: SDKResultMessage): TurnEnd | undefined {
	const outputTokens = usage.output_tokens - sdkRun.outputTokens;
	const round = { ...sdkRun.round, outputTokens };

	sdkRun.outputTokens = usage.output_tokens;
	sdkRun.round = noUsage();
	logModelCall(sdkRun.run.context.logger, sdkRun.run.context.model, round, sdkRun.run.agent.playerID);

	return spendCall(sdkRun.run, { ...noUsage(), outputTokens });
}

function noUsage(): Usage {
	return { inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 };
}

function addUsage(total: Usage, usage: Usage): void {
	total.inputTokens += usage.inputTokens;
	total.cacheReadTokens += usage.cacheReadTokens;
	total.cacheWriteTokens += usage.cacheWriteTokens;
}

// The session stays open with the prompt, so the nudge shares context.
function prompt(first: string): Prompt {
	const waiting = [first];
	let wake: (() => void) | undefined;
	let closed = false;

	async function* messages(): AsyncGenerator<SDKUserMessage> {
		for (;;) {
			const text = waiting.shift();

			if (text !== undefined) {
				yield { type: "user", message: { role: "user", content: text }, parent_tool_use_id: null };
				continue;
			}

			if (closed) {
				return;
			}

			await new Promise<void>((resolve) => {
				wake = resolve;
			});
		}
	}

	const wakeUp = (): void => {
		wake?.();
		wake = undefined;
	};

	return {
		messages: messages(),
		send: (text) => {
			waiting.push(text);
			wakeUp();
		},
		close: () => {
			closed = true;
			wakeUp();
		},
	};
}

async function beforeHook(sdkRun: SdkRun, input: PreToolUseHookInput): HookOutcome {
	const aborted = await beforeStep(sdkRun.run);

	if (aborted !== undefined) {
		stopRun(sdkRun, aborted);

		return { ...STOP, hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: "The turn was cancelled." } };
	}

	const allowed = input.tool_name.startsWith(TOOL_PREFIX);

	return {
		hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: allowed ? "allow" : "deny", ...(allowed ? {} : { permissionDecisionReason: OUTSIDE_TOOL }) },
	};
}

function afterHook(sdkRun: SdkRun, input: PostToolUseHookInput): HookOutcome {
	return playAfterCall(sdkRun, input.tool_name, input.tool_input, { text: "", isError: false });
}

function afterFailureHook(sdkRun: SdkRun, input: PostToolUseFailureHookInput): HookOutcome {
	return playAfterCall(sdkRun, input.tool_name, input.tool_input, { text: input.error, isError: true });
}

async function playAfterCall(sdkRun: SdkRun, tool: string, input: unknown, output: ToolOutput): HookOutcome {
	const end = await afterCall(sdkRun.run, tool.slice(TOOL_PREFIX.length), input, output);

	if (end === undefined) {
		return GO_ON;
	}

	stopRun(sdkRun, end);

	return STOP;
}

function stopRun(sdkRun: SdkRun, end: TurnEnd): void {
	sdkRun.end = end;
	sdkRun.stopped = true;
	sdkRun.waitForResult();
}
