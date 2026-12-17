// Calls a model through the Vercel AI SDK, so any provider works the same.
// The caller runs the tools.
// docs/design/core/bridge/model-client.md has the design.

import { APICallError, type JSONSchema7, type LanguageModel, type ModelMessage, RetryError, type SystemModelMessage, type ToolSet, jsonSchema, streamText, tool } from "ai";
import { z } from "zod";
import { type Effort, KEY_VARIABLES, type Provider } from "../config.js";
import type { RunMode } from "./run-modes.js";

// Retries after a rate limit or a server error, with backoff from 2 seconds.
const MAX_RETRIES = 3;

// A tool the model may call. The input schema is JSON Schema, which the MCP
// tools already have.
export interface ToolDefinition {
	name: string;
	description: string;
	inputSchema: JSONSchema7;
}

// cacheKey ties calls that share a start to one prompt cache. The target's
// cache options say how its provider uses it.
export interface ModelRequest {
	system: string;
	messages: ModelMessage[];
	tools: ToolDefinition[];
	signal?: AbortSignal;
	cacheKey?: string;
}

export interface ToolCall {
	id: string;
	name: string;
	input: unknown;
}

// A model_call log record carries these fields, so they are a schema.
export const USAGE = z.object({
	inputTokens: z.number().describe("Every input token, cached or not."),
	cacheReadTokens: z.number(),
	cacheWriteTokens: z.number(),
	outputTokens: z.number(),
});

export type Usage = z.infer<typeof USAGE>;

// messages are the reply as the SDK records it, reasoning included, which
// the next call in the turn sends back as they are.
export interface ModelReply {
	text: string;
	toolCalls: ToolCall[];
	messages: ModelMessage[];
	usage: Usage;
}

// What a refused credential is called in each run mode that calls through
// the client, and how the user fixes it.
const AUTH_FIXES = {
	"api-key": {
		credential: "the API key",
		fix: (provider: Provider) => `Enter another key in the setup, or check providers.${provider}.apiKey in the config file or ${KEY_VARIABLES[provider]}`,
	},
	subscription: {
		credential: "the plan sign-in",
		fix: () => "Sign in again from the Run mode menu",
	},
} satisfies Partial<Record<RunMode, { credential: string; fix: (provider: Provider) => string }>>;

export type CallMode = keyof typeof AUTH_FIXES;

// The run modes the model client calls in, as opposed to an agent SDK or a
// CLI, which run their own loop.
export function isCallMode(mode: RunMode): mode is CallMode {
	return mode in AUTH_FIXES;
}

// What a provider sends to read and write its prompt cache, on the system
// message, on the call, and in the request's headers, for a request's cache
// key. Each provider file has
// its own, and a provider that caches on its own has none.
// The SDK exports its provider options type only on its messages.
type ProviderOptions = SystemModelMessage["providerOptions"];

export interface CacheOptions {
	system?: ProviderOptions;
	call?: ProviderOptions;
	headers?: Record<string, string>;
}

export type Cache = (key: string | undefined) => CacheOptions;

// The model, its provider for the messages, the run mode for the auth
// message, the effort, where blank leaves the provider's default, and the
// provider's cache options.
export interface ModelTarget {
	model: LanguageModel;
	provider: Provider;
	mode: CallMode;
	effort: Effort | "";
	cache?: Cache;
}

export const SUBSCRIPTION_USAGE_URL = "https://chatgpt.com/settings/usage";

interface Failed {
	provider: Provider;
	mode: CallMode;
	cause: unknown;
	message: string;
}

// A plan's error code, in a refused request's body or in a stream error's
// frame, which the OpenAI package also puts in responseBody.
export function hasCode(code: string): (cause: unknown) => cause is APICallError {
	return (cause): cause is APICallError => APICallError.isInstance(cause) && (cause.responseBody ?? "").includes(code);
}

export const USAGE_LIMIT_CODE = "subscription_sharing_usage_limit_exceeded";

// A provider's message, without the period it may end with, for a message
// that adds its own sentence after it.
export function clause(message: string): string {
	return message.replace(/[.\s]+$/, "");
}

function refused(cause: unknown): boolean {
	return APICallError.isInstance(cause) && (cause.statusCode === 401 || cause.statusCode === 403);
}

// Every failure the bridge knows, first match first. The plan's codes come
// before auth, because a plan account that isn't eligible gets a 403.
const FAILURES = [
	{
		kind: "limit",
		matches: hasCode(USAGE_LIMIT_CODE),
		message: ({ message }: Failed) => `The ChatGPT plan's usage limit is reached: ${clause(message)}. ${SUBSCRIPTION_USAGE_URL} shows when it resets`,
	},
	{
		kind: "not-eligible",
		matches: hasCode("subscription_sharing_user_not_eligible"),
		message: ({ message }: Failed) => `This ChatGPT account's plan can't be used by other apps: ${message}`,
	},
	{
		kind: "unavailable",
		matches: hasCode("subscription_sharing_usage_unavailable"),
		message: ({ message }: Failed) => `ChatGPT plan usage is unavailable right now: ${message}`,
	},
	{
		kind: "unsupported",
		matches: hasCode("subscription_sharing_unsupported_capability"),
		message: ({ message }: Failed) => `The ChatGPT plan rejected a field the bridge sent, which is a bridge bug. Report it with this message: ${message}`,
	},
	{
		kind: "auth",
		matches: refused,
		message: ({ provider, mode, cause, message }: Failed) => `${provider} refused ${AUTH_FIXES[mode].credential} with ${(cause as APICallError).statusCode}: ${clause(message)}. ${AUTH_FIXES[mode].fix(provider)}`,
	},
] as const;

export type FailureKind = typeof FAILURES[number]["kind"] | "passing" | "other";

// A failure that may pass on its own: an overloaded or failing server, a rate
// limit, or a lost connection. The provider's package marks them retryable,
// mid-stream too, and fetch throws "terminated" when a stream's connection
// drops.
function passing(cause: unknown): boolean {
	if (cause instanceof TypeError) {
		return cause.message === "terminated";
	}

	return typeof cause === "object" && cause !== null && "isRetryable" in cause && cause.isRetryable === true;
}

// A failure that the agent loop handles, instead of an exception. Its kind
// says what the loop does next. A passing failure is called again after a
// wait. An auth failure stops the turn, because a retry would fail the same
// way.
export type ModelResult =
	| { ok: true; reply: ModelReply }
	| { ok: false; kind: FailureKind; error: string };

// Tools without an execute function, so the SDK returns their calls instead
// of running them.
function toToolSet(tools: ToolDefinition[]): ToolSet {
	return Object.fromEntries(tools.map(({ name, description, inputSchema }) => [
		name,
		tool({ description, inputSchema: jsonSchema(inputSchema) }),
	]));
}

// The SDK wraps the last error in a RetryError after a retry. A known failure
// gets its own message, and the rest give the last error's message. A
// provider may put something other than an error in the stream.
function modelFailure(provider: Provider, mode: CallMode, error: unknown): ModelResult {
	const tries = RetryError.isInstance(error) ? error.errors.length : 1;
	const cause = RetryError.isInstance(error) ? error.lastError : error;
	const message = cause instanceof Error ? cause.message : String(cause);
	const known = FAILURES.find(({ matches }) => matches(cause));

	if (known !== undefined) {
		return { ok: false, kind: known.kind, error: known.message({ provider, mode, cause, message }) };
	}

	return { ok: false, kind: passing(cause) ? "passing" : "other", error: `The ${provider} model call failed${tries > 1 ? ` after ${tries} tries` : ""}: ${message}` };
}

// Streams the call, because a ChatGPT plan takes only streamed calls. The SDK
// retries only before any output arrives, and passes a later error to onError
// instead of throwing it.
export async function callModel({ model, provider, mode, effort, cache }: ModelTarget, request: ModelRequest): Promise<ModelResult> {
	let streamError: { error: unknown } | undefined;
	const cacheOptions = cache?.(request.cacheKey) ?? {};

	try {
		const result = streamText({
			model,
			reasoning: effort === "" ? undefined : effort,
			instructions: { role: "system", content: request.system, providerOptions: cacheOptions.system },
			messages: request.messages,
			tools: toToolSet(request.tools),
			providerOptions: cacheOptions.call,
			headers: cacheOptions.headers,
			maxRetries: MAX_RETRIES,
			abortSignal: request.signal,
			onError: ({ error }) => {
				streamError ??= { error };
			},
		});

		await result.consumeStream();

		if (streamError !== undefined) {
			return modelFailure(provider, mode, streamError.error);
		}

		const [text, toolCalls, response, usage] = await Promise.all([result.text, result.toolCalls, result.response, result.usage]);

		return {
			ok: true,
			reply: {
				text,
				toolCalls: toolCalls.map(({ toolCallId, toolName, input }): ToolCall => ({ id: toolCallId, name: toolName, input })),
				messages: response.messages,
				// A provider that doesn't report a count counts as 0, so a sum
				// still adds up.
				usage: {
					inputTokens: usage.inputTokens ?? 0,
					cacheReadTokens: usage.inputTokenDetails.cacheReadTokens ?? 0,
					cacheWriteTokens: usage.inputTokenDetails.cacheWriteTokens ?? 0,
					outputTokens: usage.outputTokens ?? 0,
				},
			},
		};
	} catch (error) {
		// The reply's promises reject with no onError call when the call is
		// aborted, as a game load does.
		return modelFailure(provider, mode, error);
	}
}
